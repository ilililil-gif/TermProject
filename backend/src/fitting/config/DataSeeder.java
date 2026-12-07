package fitting.config;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import fitting.catalog.CatalogItem;
import fitting.catalog.CatalogItemRepository;
import fitting.outfit.Outfit;
import fitting.outfit.OutfitRepository;
import fitting.outfit.OutfitService;
import fitting.user.User;
import fitting.user.UserRepository;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import org.springframework.boot.context.properties.ConfigurationProperties;
import fitting.outfit.OutfitItem.Category;
import fitting.user.User.Role;

/** Example data for the demo and for graders: three test accounts, nine bundled demo products and a few published outfits. Safe to run repeatedly. */
@Component
@ConditionalOnProperty(prefix = "app.seed", name = "enabled", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements CommandLineRunner {

	private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

	private final SeedProperties properties;
	private final UserRepository users;
	private final CatalogItemRepository demoItems;
	private final PasswordEncoder encoder;
	private final OutfitService outfitService;
	private final OutfitRepository outfits;

	public DataSeeder(SeedProperties properties, UserRepository users, CatalogItemRepository demoItems,
			PasswordEncoder encoder, OutfitService outfitService, OutfitRepository outfits) {
		this.properties = properties;
		this.users = users;
		this.demoItems = demoItems;
		this.encoder = encoder;
		this.outfitService = outfitService;
		this.outfits = outfits;
	}

	@Override
	public void run(String... args) {
		seedAccounts();
		seedCatalog();
		seedOutfits();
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

	/** Published example outfits so the public feed is not empty. Only when there are no outfits yet. */
	private void seedOutfits() {
		if (outfits.count() > 0) {
			return;
		}
		User user1 = users.findByUsername("user1").orElse(null);
		User user2 = users.findByUsername("user2").orElse(null);
		if (user1 == null || user2 == null) {
			return;
		}
		publish(user1, "데일리 캐주얼", piece(Category.TOP, "데모 흰색 티셔츠", 1, 19900, 0.3, 0.95),
				piece(Category.BOTTOM, "데모 청바지", 1, 49900, 0.58, 0.9),
				piece(Category.SHOES, "데모 흰색 스니커즈", 1, 59900, 0.9, 0.5));
		publish(user2, "블랙 앤 네이비", piece(Category.TOP, "데모 네이비 후드", 2, 39900, 0.3, 0.95),
				piece(Category.BOTTOM, "데모 베이지 슬랙스", 2, 45900, 0.58, 0.9),
				piece(Category.SHOES, "데모 검정 로퍼", 2, 69900, 0.9, 0.5));
		publish(user1, "주말 외출", piece(Category.TOP, "데모 하늘색 셔츠", 3, 29900, 0.3, 0.95),
				piece(Category.BOTTOM, "데모 검정 반바지", 3, 25900, 0.58, 0.9));
		publish(user2, "미니멀 룩", piece(Category.TOP, "데모 흰색 티셔츠", 1, 19900, 0.3, 0.95),
				piece(Category.BOTTOM, "데모 베이지 슬랙스", 2, 45900, 0.58, 0.9),
				piece(Category.SHOES, "데모 갈색 부츠", 3, 79900, 0.9, 0.5));
		publish(user1, "봄 소풍", piece(Category.TOP, "데모 네이비 후드", 2, 39900, 0.3, 0.95),
				piece(Category.SHOES, "데모 흰색 스니커즈", 1, 59900, 0.9, 0.5));
	}

	private void publish(User owner, String title, OutfitItemRequest... items) {
		Outfit outfit = outfitService.create(owner, new OutfitRequest(title, List.of(items)));
		outfitService.publish(owner, outfit.getId());
	}

	private static OutfitItemRequest piece(Category category, String title, int n, int price, double y, double scale) {
		return new OutfitItemRequest(category, title, "/demo/" + category.name().toLowerCase() + "-" + n + ".png", null,
				price, 0.5, y, scale);
	}

	private static boolean isBlank(String value) {
		return value == null || value.isBlank();
	}

	/**
	 * app.seed.*: example data created at startup. Passwords come from the environment, never from the repository;
	 * without them no accounts are created.
	 */
	@ConfigurationProperties(prefix = "app.seed")
	public record SeedProperties(boolean enabled, String userPassword, String adminPassword) {
	}
}
