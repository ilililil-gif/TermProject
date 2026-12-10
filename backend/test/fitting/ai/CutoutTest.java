package fitting.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;

import javax.imageio.ImageIO;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import fitting.catalog.ImageProxyService;
import fitting.catalog.ProxiedImage;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.OutfitItem.Category;
import fitting.outfit.OutfitService;
import fitting.support.DatabaseCleaner;
import fitting.user.JwtService;
import fitting.user.User;
import fitting.user.User.Role;
import fitting.user.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = { "app.gemini.api-key=test-key", "app.gemini.daily-limit=2" })
class CutoutTest {

	@Autowired
	MockMvc mvc;
	@Autowired
	UserRepository users;
	@Autowired
	OutfitService outfits;
	@Autowired
	JwtService jwt;
	@Autowired
	DatabaseCleaner cleaner;
	@Autowired
	CutoutRepository cutouts;
	@MockitoBean
	GeminiImageClient gemini;
	@MockitoBean
	ImageProxyService proxy;

	User owner;
	String token;

	/** A white picture with a red 20x20 square in the middle and a white square inside it. */
	static byte[] photo() throws Exception {
		BufferedImage image = new BufferedImage(60, 60, BufferedImage.TYPE_INT_RGB);
		var g = image.createGraphics();
		g.setColor(Color.WHITE);
		g.fillRect(0, 0, 60, 60);
		g.setColor(Color.RED);
		g.fillRect(20, 20, 20, 20);
		g.setColor(Color.WHITE);
		g.fillRect(27, 27, 6, 6);
		g.dispose();
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		ImageIO.write(image, "png", out);
		return out.toByteArray();
	}

	@BeforeEach
	void setUp() throws Exception {
		cleaner.clear();
		owner = users.save(new User("owner", "hash", Role.USER));
		token = jwt.issue(owner);
		when(proxy.fetch(anyString())).thenReturn(new ProxiedImage(new byte[] { 1 }, "image/jpeg"));
		when(gemini.generate(anyString(), any())).thenReturn(new GeminiImageClient.GeneratedImage(photo(), "image/png"));
	}

	ResultActions cut(String json, String bearer) throws Exception {
		var request = post("/api/ai/cutout").contentType(MediaType.APPLICATION_JSON).content(json);
		return mvc.perform(bearer == null ? request : request.header("Authorization", "Bearer " + bearer));
	}

	static final String JSON = "{\"imageUrl\":\"https://image.msscdn.net/a.jpg\",\"category\":\"TOP\"}";

	@Test
	void cutout_keepsOnlyTheChosenKind_savesTransparentPicture_andItIsPublic() throws Exception {
		String path = com.jayway.jsonpath.JsonPath.read(
				cut(JSON, token).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(), "$.imageUrl");
		assertThat(path).matches("/api/cutouts/[0-9]+");

		ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
		verify(gemini).generate(prompt.capture(), any());
		assertThat(prompt.getValue()).contains("ONLY the top").contains("pure, solid white");

		// anyone may load it, no login needed
		byte[] png = mvc.perform(get(path)).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG))
				.andReturn().getResponse().getContentAsByteArray();
		BufferedImage image = ImageIO.read(new ByteArrayInputStream(png));
		assertThat(image.getRGB(2, 2) >>> 24).isZero(); // background is see-through
		assertThat(image.getRGB(22, 22) >>> 24).isEqualTo(255); // the garment stays
		assertThat(image.getRGB(30, 30) >>> 24).isEqualTo(255); // white inside the garment stays
	}

	@Test
	void cutout_canBeUsedAsAnOutfitPicture_butOtherLocalPathsCannot() throws Exception {
		String path = com.jayway.jsonpath.JsonPath.read(
				cut(JSON, token).andReturn().getResponse().getContentAsString(), "$.imageUrl");

		outfits.create(owner, new OutfitRequest("코디", List.of(
				new OutfitItemRequest(Category.TOP, "상의", path, null, null, 0.5, 0.5, 0.5))));
		org.junit.jupiter.api.Assertions.assertThrows(fitting.common.ApiException.ValidationException.class,
				() -> outfits.create(owner, new OutfitRequest("코디", List.of(
						new OutfitItemRequest(Category.TOP, "상의", "/api/cutouts/x", null, null, 0.5, 0.5, 0.5)))));
	}

	@Test
	void cutout_refusesAnonymous_nonHttps_andUnknownPictures() throws Exception {
		cut(JSON, null).andExpect(status().isUnauthorized());
		cut("{\"imageUrl\":\"http://x.com/a.jpg\",\"category\":\"TOP\"}", token).andExpect(status().isBadRequest());
		cut("{\"imageUrl\":\"https://x.com/a.jpg\"}", token).andExpect(status().isBadRequest());
		mvc.perform(get("/api/cutouts/999999")).andExpect(status().isNotFound());
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void cutout_countsAgainstTheDailyLimit_onlyWhenItWorked() throws Exception {
		cut(JSON, token).andExpect(status().isOk());
		cut(JSON, token).andExpect(status().isOk());
		cut(JSON, token).andExpect(status().isTooManyRequests());
		assertThat(cutouts.count()).isEqualTo(2);
	}
}
