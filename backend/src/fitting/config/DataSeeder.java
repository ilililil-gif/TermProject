package fitting.config;

import java.util.Arrays;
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

/**
 * Example data for the demo and for graders: three test accounts, three example products (one top, bottoms and shoes from
 * Musinsa, pictures bundled under /demo/) and a few published outfits. Safe to run repeatedly.
 */
@Component
@ConditionalOnProperty(prefix = "app.seed", name = "enabled", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements CommandLineRunner {

	private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

	/** One example product: what the catalog offers and what the seeded outfits wear. Its picture is /demo/<category>.png. */
	record DemoProduct(Category category, String title, String link, int price) {

		String imageUrl() {
			return "/demo/" + category.name().toLowerCase() + ".png";
		}

		CatalogItem toCatalogItem() {
			return new CatalogItem(category, title, imageUrl(), link, price);
		}

		/** The placement is not drawn anymore; the fixed values only satisfy the API. */
		OutfitItemRequest toOutfitItem() {
			return new OutfitItemRequest(category, title, imageUrl(), link, price, 0.5, 0.5, 1);
		}
	}

	// Names, sale prices and links as listed on Musinsa on 2026-12-07. The landing page (frontend/src/HeroLook.tsx) shows
	// the same three products; change both together.
	static final DemoProduct TOP = new DemoProduct(Category.TOP, "이지스티치 다이렉션 기모 맨투맨",
			"https://www.musinsa.com/products/7675619", 24400);
	static final DemoProduct BOTTOM = new DemoProduct(Category.BOTTOM, "다이브인 루즈드 와이드 플레어 데님 팬츠",
			"https://www.musinsa.com/products/7242243", 109000);
	static final DemoProduct SHOES = new DemoProduct(Category.SHOES, "킨치 PIMO 샌드",
			"https://www.musinsa.com/products/5110946", 134250);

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
		List<CatalogItem> items = List.of(TOP.toCatalogItem(), BOTTOM.toCatalogItem(), SHOES.toCatalogItem());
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
		publish(user1, "기모 맨투맨 데일리룩", TOP, BOTTOM, SHOES);
		publish(user2, "와이드 데님 코디", BOTTOM, SHOES);
		publish(user1, "맨투맨에 데님", TOP, BOTTOM);
	}

	private void publish(User owner, String title, DemoProduct... products) {
		List<OutfitItemRequest> items = Arrays.stream(products).map(DemoProduct::toOutfitItem).toList();
		Outfit outfit = outfitService.create(owner, new OutfitRequest(title, items));
		outfitService.publish(owner, outfit.getId());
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
