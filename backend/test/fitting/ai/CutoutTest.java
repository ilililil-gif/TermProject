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
		assertThat(path).matches("/api/cutouts/[0-9a-f-]{36}");

		ArgumentCaptor<String> prompt = ArgumentCaptor.forClass(String.class);
		verify(gemini).generate(prompt.capture(), any());
		assertThat(prompt.getValue()).contains("ONLY the top").contains("pure, solid white");

		// anyone may load it, no login needed
		byte[] png = mvc.perform(get(path)).andExpect(status().isOk()).andExpect(content().contentType(MediaType.IMAGE_PNG))
				.andReturn().getResponse().getContentAsByteArray();
		BufferedImage image = ImageIO.read(new ByteArrayInputStream(png));
		// the empty margin is cut off: the 20x20 garment plus 6 pixels around it, at (6,6)..(25,25)
		assertThat(image.getWidth()).isEqualTo(32);
		assertThat(image.getHeight()).isEqualTo(32);
		assertThat(image.getRGB(2, 2) >>> 24).isZero(); // background is see-through
		assertThat(image.getRGB(8, 8) >>> 24).isEqualTo(255); // the garment stays
		assertThat(image.getRGB(16, 16) >>> 24).isEqualTo(255); // white inside the garment stays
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
	void cutout_cannotBeFoundByCountingNumbers() throws Exception {
		Cutout saved = cutouts.save(new Cutout(1L, new byte[] { 1 }, java.time.Instant.now()));

		mvc.perform(get("/api/cutouts/" + saved.getId())).andExpect(status().isNotFound());
		mvc.perform(get("/api/cutouts/" + saved.getCode())).andExpect(status().isOk());
	}

	@Test
	void cutout_refusesAnonymous_nonHttps_andUnknownPictures() throws Exception {
		cut(JSON, null).andExpect(status().isUnauthorized());
		cut("{\"imageUrl\":\"http://x.com/a.jpg\",\"category\":\"TOP\"}", token).andExpect(status().isBadRequest());
		cut("{\"imageUrl\":\"https://x.com/a.jpg\"}", token).andExpect(status().isBadRequest());
		mvc.perform(get("/api/cutouts/999999")).andExpect(status().isNotFound());
		verify(gemini, never()).generate(anyString(), any());
	}

	@Autowired
	fitting.user.AccountService account;
	@Autowired
	org.springframework.security.crypto.password.PasswordEncoder encoder;

	private String newCutout(User maker) {
		return "/api/cutouts/" + cutouts.save(new Cutout(maker.getId(), new byte[] { 1 }, java.time.Instant.now())).ref();
	}

	private OutfitRequest outfitShowing(String picture) {
		return new OutfitRequest("코디", List.of(new OutfitItemRequest(Category.TOP, "상의", picture, null, null, 0.5, 0.5, 0.5)));
	}

	@Test
	void deletingAnAccount_keepsCutoutsAnotherOutfitStillShows_andRemovesTheRest() throws Exception {
		User maker = users.save(new User("maker", encoder.encode("password123"), Role.USER));
		String copied = newCutout(maker);
		String inOwnOutfit = newCutout(maker);
		String loose = newCutout(maker);
		outfits.create(owner, outfitShowing(copied)); // what a copy of maker's outfit looks like
		outfits.create(maker, outfitShowing(inOwnOutfit));

		account.delete(maker, new fitting.user.AuthDtos.DeleteAccountRequest("password123"));

		mvc.perform(get(copied)).andExpect(status().isOk());
		mvc.perform(get(inOwnOutfit)).andExpect(status().isNotFound());
		mvc.perform(get(loose)).andExpect(status().isNotFound());
	}

	@Test
	void cutout_keepsOnlyTheNewestUnusedOnes() throws Exception {
		String oldestUsed = newCutout(owner);
		String oldestLoose = newCutout(owner);
		for (int i = 0; i < CutoutService.MAX_KEPT; i++) {
			newCutout(owner);
		}
		outfits.create(owner, outfitShowing(oldestUsed));

		cut(JSON, token).andExpect(status().isOk());

		mvc.perform(get(oldestUsed)).andExpect(status().isOk()); // an outfit shows it
		mvc.perform(get(oldestLoose)).andExpect(status().isNotFound());
		assertThat(cutouts.count()).isEqualTo(CutoutService.MAX_KEPT + 2L); // 50 newest + the used old one + the new one
	}

	@Test
	void cutout_countsAgainstTheDailyLimit_onlyWhenItWorked() throws Exception {
		cut(JSON, token).andExpect(status().isOk());
		cut(JSON, token).andExpect(status().isOk());
		cut(JSON, token).andExpect(status().isTooManyRequests());
		assertThat(cutouts.count()).isEqualTo(2);
	}
}
