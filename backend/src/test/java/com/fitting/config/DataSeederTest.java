package com.fitting.config;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.fitting.catalog.CatalogItemRepository;
import com.fitting.outfit.Category;
import com.fitting.outfit.OutfitRepository;
import com.fitting.outfit.OutfitService;
import com.fitting.outfit.OutfitStatus;
import com.fitting.support.DatabaseCleaner;
import com.fitting.user.Role;
import com.fitting.user.User;
import com.fitting.user.UserRepository;

@SpringBootTest
class DataSeederTest {

	@Autowired
	UserRepository users;
	@Autowired
	CatalogItemRepository demoItems;
	@Autowired
	PasswordEncoder encoder;
	@Autowired
	OutfitService outfitService;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	DatabaseCleaner cleaner;

	@BeforeEach
	void setUp() {
		cleaner.clear();
		demoItems.deleteAll();
	}

	DataSeeder seeder(String userPassword, String adminPassword) {
		return new DataSeeder(new SeedProperties(true, userPassword, adminPassword), users, demoItems, encoder, outfitService,
				outfits);
	}

	@Test
	void seeder_isIdempotent() throws Exception {
		DataSeeder seeder = seeder("user-password-1", "admin-password-1");

		seeder.run();
		long users1 = users.count();
		long items1 = demoItems.count();
		seeder.run();

		assertThat(users1).isEqualTo(3);
		assertThat(items1).isEqualTo(9);
		assertThat(outfits.count()).isEqualTo(5);
		assertThat(users.count()).isEqualTo(users1);
		assertThat(demoItems.count()).isEqualTo(items1);
	}

	@Test
	void seededAccounts_haveRolesAndHashedPasswords() throws Exception {
		seeder("user-password-1", "admin-password-1").run();

		User user1 = users.findByUsername("user1").orElseThrow();
		User admin = users.findByUsername("admin").orElseThrow();
		assertThat(user1.getRole()).isEqualTo(Role.USER);
		assertThat(users.findByUsername("user2").orElseThrow().getRole()).isEqualTo(Role.USER);
		assertThat(admin.getRole()).isEqualTo(Role.ADMIN);
		assertThat(user1.getPasswordHash()).isNotEqualTo("user-password-1");
		assertThat(encoder.matches("user-password-1", user1.getPasswordHash())).isTrue();
		assertThat(encoder.matches("admin-password-1", admin.getPasswordHash())).isTrue();
	}

	@Test
	void seeder_withoutPasswords_skipsAccountsButSeedsCatalog() throws Exception {
		seeder("", null).run();

		assertThat(users.count()).isZero();
		assertThat(demoItems.count()).isEqualTo(9);
	}

	@Test
	void seededCatalog_hasThreeItemsPerCategory_withBundledImages() throws Exception {
		seeder("user-password-1", "admin-password-1").run();

		for (Category category : Category.values()) {
			assertThat(demoItems.findByCategoryOrderByIdAsc(category)).hasSize(3)
					.allSatisfy(item -> assertThat(item.getImageUrl()).startsWith("/demo/"));
		}
	}

	@Test
	void seededOutfits_arePublished_andNotDuplicated() throws Exception {
		DataSeeder seeder = seeder("user-password-1", "admin-password-1");

		seeder.run();
		seeder.run();

		assertThat(outfits.findAll()).hasSize(5).allSatisfy(o -> {
			assertThat(o.getStatus()).isEqualTo(OutfitStatus.PUBLISHED);
			assertThat(o.getItems()).isNotEmpty();
		});
	}

	@Test
	void seeder_withoutPasswords_createsNoOutfits() throws Exception {
		seeder("", null).run();

		assertThat(outfits.count()).isZero();
	}
}
