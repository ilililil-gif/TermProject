package com.fitting.ai;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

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

/** No GEMINI_API_KEY (the default): the feature reports itself as unavailable and never calls out. */
@SpringBootTest
@AutoConfigureMockMvc
class AiPreviewNotConfiguredTest {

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

	User owner;
	String token;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		owner = users.save(new User("owner", "hash", Role.USER));
		token = jwt.issue(owner);
	}

	@Test
	void preview_withoutKey_returns503_andNeverCallsGemini() throws Exception {
		Outfit o = outfits.create(owner, new OutfitRequest("코디", List.of(
				new OutfitItemRequest(Category.TOP, "상품", "/demo/top-1.png", null, null, 0.5, 0.5, 0.5))));

		mvc.perform(post("/api/outfits/" + o.getId() + "/ai-preview").header("Authorization", "Bearer " + token))
				.andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.code").value("UNAVAILABLE"));
		verify(gemini, never()).generate(anyString(), any());
	}

	@Test
	void status_withoutKey_reportsDisabled() throws Exception {
		mvc.perform(get("/api/ai/status").header("Authorization", "Bearer " + token)).andExpect(status().isOk())
				.andExpect(jsonPath("$.enabled").value(false));
	}
}
