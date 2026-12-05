package com.fitting.config;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.fitting.catalog.CatalogItem;
import com.fitting.catalog.CatalogItemRepository;
import com.fitting.outfit.Category;
import com.fitting.user.Role;
import com.fitting.user.User;
import com.fitting.user.UserRepository;

/** Example data for the demo and for graders: three test accounts and nine bundled demo products. Safe to run repeatedly. */
@Component
@ConditionalOnProperty(prefix = "app.seed", name = "enabled", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements CommandLineRunner {

	private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

	private final SeedProperties properties;
	private final UserRepository users;
	private final CatalogItemRepository demoItems;
	private final PasswordEncoder encoder;

	public DataSeeder(SeedProperties properties, UserRepository users, CatalogItemRepository demoItems,
			PasswordEncoder encoder) {
		this.properties = properties;
		this.users = users;
		this.demoItems = demoItems;
		this.encoder = encoder;
	}

	@Override
	public void run(String... args) {
		seedAccounts();
		seedCatalog();
	}

	private void seedAccounts() {
		if (isBlank(properties.userPassword()) || isBlank(properties.adminPassword())) {
			log.warn("SEED_USER_PASSWORD / SEED_ADMIN_PASSWORD not set: example accounts were not created");
			return;
		}
		createIfMissing("user1", properties.userPassword(), Role.USER);
		createIfMissing("user2", properties.userPassword(), Role.USER);
		createIfMissing("admin", properties.adminPassword(), Role.ADMIN);
	}

	private void createIfMissing(String username, String password, Role role) {
		if (!users.existsByUsername(username)) {
			users.save(new User(username, encoder.encode(password), role));
		}
	}

	private void seedCatalog() {
		if (demoItems.count() > 0) {
			return;
		}
		List<CatalogItem> items = List.of(
				new CatalogItem(Category.TOP, "데모 흰색 티셔츠", "/demo/top-1.png", null, 19900),
				new CatalogItem(Category.TOP, "데모 네이비 후드", "/demo/top-2.png", null, 39900),
				new CatalogItem(Category.TOP, "데모 하늘색 셔츠", "/demo/top-3.png", null, 29900),
				new CatalogItem(Category.BOTTOM, "데모 청바지", "/demo/bottom-1.png", null, 49900),
				new CatalogItem(Category.BOTTOM, "데모 베이지 슬랙스", "/demo/bottom-2.png", null, 45900),
				new CatalogItem(Category.BOTTOM, "데모 검정 반바지", "/demo/bottom-3.png", null, 25900),
				new CatalogItem(Category.SHOES, "데모 흰색 스니커즈", "/demo/shoes-1.png", null, 59900),
				new CatalogItem(Category.SHOES, "데모 검정 로퍼", "/demo/shoes-2.png", null, 69900),
				new CatalogItem(Category.SHOES, "데모 갈색 부츠", "/demo/shoes-3.png", null, 79900));
		demoItems.saveAll(items);
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}
}
