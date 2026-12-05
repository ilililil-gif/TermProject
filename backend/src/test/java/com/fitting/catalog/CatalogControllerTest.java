package com.fitting.catalog;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import com.fitting.outfit.Category;
import com.fitting.support.DatabaseCleaner;
import com.fitting.user.JwtService;
import com.fitting.user.Role;
import com.fitting.user.User;
import com.fitting.user.UserRepository;

@SpringBootTest
@AutoConfigureMockMvc
class CatalogControllerTest {

	@Autowired
	MockMvc mvc;
	@Autowired
	UserRepository users;
	@Autowired
	CatalogItemRepository demoItems;
	@Autowired
	DatabaseCleaner cleaner;
	@Autowired
	JwtService jwt;

	String token;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		demoItems.deleteAll();
		demoItems.save(new CatalogItem(Category.TOP, "데모 티셔츠", "/demo/top-1.png", null, 15000));
		demoItems.save(new CatalogItem(Category.BOTTOM, "데모 바지", "/demo/bottom-1.png", null, 30000));
		token = jwt.issue(users.save(new User("user1", "hash", Role.USER)));
	}

	@Test
	void search_withoutLogin_returns401() throws Exception {
		mvc.perform(get("/api/catalog/search").param("category", "TOP").param("query", "셔츠"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void image_withoutLogin_returns401() throws Exception {
		mvc.perform(get("/api/catalog/image").param("url", "https://a.pstatic.net/a.png"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void search_withoutNaverKeys_returnsDemoItemsOfTheCategory() throws Exception {
		mvc.perform(get("/api/catalog/search").param("category", "TOP").param("query", "셔츠")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].title").value("데모 티셔츠"))
				.andExpect(jsonPath("$[0].category").value("TOP"))
				.andExpect(jsonPath("$[0].source").value("demo"))
				.andExpect(jsonPath("$[0].preCut").value(true));
	}

	@Test
	void search_unknownCategory_returns400Json() throws Exception {
		mvc.perform(get("/api/catalog/search").param("category", "HAT").param("query", "x")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
	}

	@Test
	void image_hostNotAllowed_returns400() throws Exception {
		mvc.perform(get("/api/catalog/image").param("url", "https://evil.example.com/a.png")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
	}
}
