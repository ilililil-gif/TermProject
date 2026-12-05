package com.fitting.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fitting.catalog.ImageProxyService;
import com.fitting.catalog.ProxiedImage;
import com.fitting.common.UpstreamException;
import com.fitting.outfit.Category;
import com.fitting.outfit.Outfit;
import com.fitting.outfit.OutfitItemRequest;
import com.fitting.outfit.OutfitRequest;
import com.fitting.outfit.OutfitService;
import com.fitting.support.DatabaseCleaner;
import com.fitting.user.JwtService;
import com.fitting.user.Role;
import com.fitting.user.User;
import com.fitting.user.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = { "app.gemini.api-key=test-key", "app.gemini.daily-limit=2" })
class AiPreviewControllerTest {

	static final byte[] RESULT = { 7, 7, 7 };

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
	@MockitoBean
	GeminiImageClient gemini;
	@MockitoBean
	ImageProxyService proxy;

	User owner;
	User other;
	String ownerToken;
	String otherToken;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		owner = users.save(new User("owner", "hash", Role.USER));
		other = users.save(new User("other", "hash", Role.USER));
		ownerToken = jwt.issue(owner);
		otherToken = jwt.issue(other);
		when(gemini.generate(anyString(), any())).thenReturn(new GeminiImageClient.GeneratedImage(RESULT, "image/png"));
	}

	OutfitItemRequest item(Category c, String imageUrl) {
		return new OutfitItemRequest(c, "상품", imageUrl, null, null, 0.5, 0.5, 0.5);
	}

	Outfit outfitWithDemoItems() {
		return outfits.create(owner, new OutfitRequest("코디", List.of(
				item(Category.SHOES, "/demo/shoes-1.png"),
				item(Category.TOP, "/demo/top-1.png"),
				item(Category.BOTTOM, "/demo/bottom-1.png"))));
	}

	ResultActions preview(Long id, String token) throws Exception {
		var request = post("/api/outfits/" + id + "/ai-preview");
		return mvc.perform(token == null ? request : request.header("Authorization", "Bearer " + token));
	}

	@Test
	void preview_withoutToken_returns401() throws Exception {
		preview(outfitWithDemoItems().getId(), null).andExpect(status().isUnauthorized());
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void preview_owner_returnsImageAndSendsItemsInTopBottomShoesOrder() throws Exception {
		Outfit o = outfitWithDemoItems();

		preview(o.getId(), ownerToken).andExpect(status().isOk())
				.andExpect(jsonPath("$.mimeType").value("image/png"))
				.andExpect(jsonPath("$.imageBase64").value(Base64.getEncoder().encodeToString(RESULT)))
				.andExpect(jsonPath("$.remainingToday").value(1));

		@SuppressWarnings("unchecked")
		ArgumentCaptor<List<GeminiImageClient.InputImage>> images = ArgumentCaptor.forClass(List.class);
		verify(gemini).generate(anyString(), images.capture());
		assertThat(images.getValue()).extracting(GeminiImageClient.InputImage::label).containsExactly("TOP", "BOTTOM", "SHOES");
		assertThat(images.getValue()).allSatisfy(i -> {
			assertThat(i.bytes()).isNotEmpty();
			assertThat(i.mimeType()).isEqualTo("image/png");
		});
	}

	@Test
	void preview_otherUsersDraft_returns404_andNeverCallsGemini() throws Exception {
		preview(outfitWithDemoItems().getId(), otherToken).andExpect(status().isNotFound());
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void preview_otherUsersPublishedOutfit_isAllowed() throws Exception {
		Outfit o = outfits.publish(owner, outfitWithDemoItems().getId());
		preview(o.getId(), otherToken).andExpect(status().isOk());
	}

	@Test
	void preview_outfitWithoutItems_returns409() throws Exception {
		Outfit empty = outfits.create(owner, new OutfitRequest("빈 코디", List.of()));
		preview(empty.getId(), ownerToken).andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("INVALID_STATE"));
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void preview_dailyLimitReached_returns429_andDoesNotCallGeminiAgain() throws Exception {
		Long id = outfitWithDemoItems().getId();
		preview(id, ownerToken).andExpect(status().isOk());
		preview(id, ownerToken).andExpect(status().isOk()).andExpect(jsonPath("$.remainingToday").value(0));

		preview(id, ownerToken).andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.code").value("QUOTA_EXCEEDED"));
		verify(gemini, org.mockito.Mockito.times(2)).generate(anyString(), any());
	}

	@Test
	void preview_limitIsPerUser() throws Exception {
		Outfit o = outfits.publish(owner, outfitWithDemoItems().getId());
		preview(o.getId(), ownerToken).andExpect(status().isOk());
		preview(o.getId(), ownerToken).andExpect(status().isOk());
		preview(o.getId(), ownerToken).andExpect(status().isTooManyRequests());

		preview(o.getId(), otherToken).andExpect(status().isOk());
	}

	@Test
	void preview_geminiFails_returns502_andDoesNotConsumeQuota() throws Exception {
		Long id = outfitWithDemoItems().getId();
		when(gemini.generate(anyString(), any())).thenThrow(new UpstreamException("AI 서비스가 응답하지 않습니다."));

		preview(id, ownerToken).andExpect(status().isBadGateway()).andExpect(jsonPath("$.code").value("UPSTREAM_ERROR"));
		preview(id, ownerToken).andExpect(status().isBadGateway());
		preview(id, ownerToken).andExpect(status().isBadGateway()); // still not "quota exceeded"

		mvc.perform(get("/api/ai/status").header("Authorization", "Bearer " + ownerToken))
				.andExpect(jsonPath("$.remainingToday").value(2));
	}

	@Test
	void preview_remoteItemImage_isFetchedThroughTheSafeImageProxy() throws Exception {
		when(proxy.fetch("https://shopping-phinf.pstatic.net/a.jpg")).thenReturn(new ProxiedImage(new byte[] { 5 }, "image/jpeg"));
		Outfit o = outfits.create(owner, new OutfitRequest("코디",
				List.of(item(Category.TOP, "https://shopping-phinf.pstatic.net/a.jpg"))));

		preview(o.getId(), ownerToken).andExpect(status().isOk());

		verify(proxy).fetch("https://shopping-phinf.pstatic.net/a.jpg");
	}

	@Test
	void preview_proxyRefusesImage_returns4xxOr5xx_notSuccess_andNoQuotaUsed() throws Exception {
		when(proxy.fetch(anyString())).thenThrow(new UpstreamException("이미지를 가져오지 못했습니다."));
		Outfit o = outfits.create(owner, new OutfitRequest("코디",
				List.of(item(Category.TOP, "https://evil.example.com/a.jpg"))));

		preview(o.getId(), ownerToken).andExpect(status().isBadGateway());
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void preview_demoPathEscapingTheDemoFolder_isRejected() throws Exception {
		Outfit o = outfits.create(owner, new OutfitRequest("코디",
				List.of(item(Category.TOP, "/demo/../application.yml"))));

		preview(o.getId(), ownerToken).andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.message").value(containsString("이미지")));
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void status_reportsEnabledLimitAndRemaining() throws Exception {
		mvc.perform(get("/api/ai/status").header("Authorization", "Bearer " + ownerToken)).andExpect(status().isOk())
				.andExpect(jsonPath("$.enabled").value(true)).andExpect(jsonPath("$.dailyLimit").value(2))
				.andExpect(jsonPath("$.remainingToday").value(2));
	}

	@Test
	void status_withoutToken_returns401() throws Exception {
		mvc.perform(get("/api/ai/status")).andExpect(status().isUnauthorized());
	}
}
