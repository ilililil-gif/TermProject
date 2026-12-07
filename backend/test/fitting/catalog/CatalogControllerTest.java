package fitting.catalog;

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

import fitting.support.DatabaseCleaner;
import fitting.user.JwtService;
import fitting.user.User;
import fitting.user.UserRepository;
import fitting.outfit.OutfitItem.Category;
import fitting.user.User.Role;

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
	void items_withoutLogin_returns401() throws Exception {
		mvc.perform(get("/api/catalog/items").param("category", "TOP"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void items_returnsDemoItemsOfTheCategory() throws Exception {
		mvc.perform(get("/api/catalog/items").param("category", "TOP")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].title").value("데모 티셔츠"))
				.andExpect(jsonPath("$[0].category").value("TOP"))
				.andExpect(jsonPath("$[0].source").value("demo"));
	}

	@Test
	void items_unknownCategory_returns400Json() throws Exception {
		mvc.perform(get("/api/catalog/items").param("category", "HAT")
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
	}
}
