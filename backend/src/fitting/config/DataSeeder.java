package fitting.config;

import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import fitting.catalog.CatalogItem;
import fitting.catalog.CatalogItemRepository;
import fitting.outfit.Gender;
import fitting.outfit.Outfit;
import fitting.outfit.OutfitRepository;
import fitting.outfit.OutfitService;
import fitting.outfit.Season;
import fitting.outfit.Style;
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

	/**
	 * One example product: what the catalog offers and what the seeded outfits wear. The picture is either bundled under
	 * /demo/ or a Musinsa picture address (shown from the shop, not stored here). A null price means "not listed".
	 */
	record DemoProduct(Category category, String title, String imageUrl, String link, Integer price) {

		CatalogItem toCatalogItem() {
			return new CatalogItem(category, title, imageUrl(), link, price);
		}

		/** The placement is not drawn anymore; the fixed values only satisfy the API. */
		OutfitItemRequest toOutfitItem() {
			return new OutfitItemRequest(category, title, imageUrl, link, price, 0.5, 0.5, 1);
		}
	}

	// Names, sale prices and links as listed on Musinsa on 2026-12-07. The landing page (frontend/src/HeroLook.tsx) shows
	// the same three products; change both together.
	static final DemoProduct TOP = new DemoProduct(Category.TOP, "이지스티치 다이렉션 기모 맨투맨", "/demo/top.png",
			"https://www.musinsa.com/products/7675619", 24400);
	static final DemoProduct BOTTOM = new DemoProduct(Category.BOTTOM, "다이브인 루즈드 와이드 플레어 데님 팬츠", "/demo/bottom.png",
			"https://www.musinsa.com/products/7242243", 109000);
	static final DemoProduct SHOES = new DemoProduct(Category.SHOES, "킨치 PIMO 샌드", "/demo/shoes.png",
			"https://www.musinsa.com/products/5110946", 134250);

	// A second example of each kind: cut-out pictures bundled under /demo/, trimmed so they look as big as the first three.
	static final DemoProduct TOP2 = new DemoProduct(Category.TOP, "부클 래글런 크롭 라운드 니트 OATMEAL",
			"/demo/top2.webp",
			"https://www.musinsa.com/products/5507292", 49820);
	static final DemoProduct BOTTOM2 = new DemoProduct(Category.BOTTOM, "VLAD 원턱 커브드 트랙 스웻 팬츠_피그먼트 차콜",
			"/demo/bottom2.webp",
			"https://www.musinsa.com/products/5367961", 25900);
	static final DemoProduct SHOES2 = new DemoProduct(Category.SHOES, "스틱 러기드 화이트",
			"/demo/shoes2.webp",
			"https://www.musinsa.com/products/3453571", 66750);
	static final DemoProduct BOTTOM3 = new DemoProduct(Category.BOTTOM, "클래식 옥스포드 워크 팬츠 (BLACK)",
			"/demo/bottom3.webp",
			"https://www.musinsa.com/products/6461382", 34500);

	static final DemoProduct TOP3 = new DemoProduct(Category.TOP, "TAG TEE - OFF WHITE",
			"/demo/top3.webp",
			"https://www.musinsa.com/products/6058385", 39000);
	static final DemoProduct TOP4 = new DemoProduct(Category.TOP, "GOTHIC SWEATSHIRT navy",
			"/demo/top4.webp",
			"https://www.musinsa.com/products/5887165", 35600);
	static final DemoProduct BOTTOM4 = new DemoProduct(Category.BOTTOM, "W.W. II SELVEDGE STRAIGHT PANTS_REPAIR BLUE",
			"/demo/bottom4.webp",
			"https://www.musinsa.com/products/6941681", 151200);

	// The example accessories (cut-outs too).
	static final DemoProduct TIE = new DemoProduct(Category.ACCESSORY, "실크 터치 솔리드 스탠다드핏 오토매틱 타이_블랙",
			"/demo/tie.webp",
			"https://www.musinsa.com/products/5990488", 10530);
	static final DemoProduct MUFFLER = new DemoProduct(Category.ACCESSORY, "[캐시미어]골지 짜임 머플러 - 4color",
			"/demo/muffler.webp",
			"https://www.musinsa.com/products/7352097", 39900);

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
		// By title, so a database made before a product was added gets it too.
		Set<String> have = demoItems.findAll().stream().map(CatalogItem::getTitle).collect(Collectors.toSet());
		demoItems.saveAll(Stream.of(TOP, TOP2, BOTTOM, BOTTOM2, BOTTOM3, SHOES, SHOES2, TIE, MUFFLER,
				TOP3, TOP4, BOTTOM4)
				.filter(p -> !have.contains(p.title())).map(DemoProduct::toCatalogItem).toList());
	}

	/** Published example outfits so the public feed is not empty. One is added only if its owner has none with that title. */
	private void seedOutfits() {
		User user1 = users.findByUsername("user1").orElse(null);
		User user2 = users.findByUsername("user2").orElse(null);
		if (user1 == null || user2 == null) {
			return;
		}
		// All of them are unisex pieces, so every example outfit is for both genders.
		publish(user1, "기모 맨투맨 데일리룩", List.of(Season.FALL, Season.WINTER), List.of(Style.CASUAL, Style.STREET), TOP, BOTTOM, SHOES);
		publish(user2, "와이드 데님 코디", List.of(Season.SPRING, Season.FALL), List.of(Style.CASUAL, Style.VINTAGE), BOTTOM, SHOES);
		publish(user1, "맨투맨에 데님", List.of(Season.SPRING, Season.FALL), List.of(Style.CASUAL), TOP, BOTTOM);
		publish(user1, "오트밀 니트에 데님", List.of(Season.FALL, Season.WINTER), List.of(Style.CASUAL, Style.MINIMAL), TOP2, BOTTOM, SHOES);
		publish(user2, "니트와 트랙 팬츠 데일리", List.of(Season.FALL, Season.WINTER), List.of(Style.SPORTY, Style.MINIMAL), TOP2, BOTTOM2, SHOES2);
		publish(user1, "올 화이트 스니커즈 룩", List.of(Season.SPRING, Season.FALL), List.of(Style.STREET, Style.SPORTY), TOP, BOTTOM2, SHOES2);
		publish(user2, "맨투맨에 트랙 팬츠", List.of(Season.FALL, Season.WINTER), List.of(Style.STREET, Style.SPORTY), TOP, BOTTOM2, SHOES);
		publish(user1, "니트와 와이드 데님", List.of(Season.FALL, Season.WINTER), List.of(Style.CASUAL, Style.MINIMAL), TOP2, BOTTOM);
		publish(user2, "가볍게 입는 니트 코디", List.of(Season.SPRING, Season.FALL), List.of(Style.MINIMAL, Style.CASUAL), TOP2, BOTTOM2, SHOES);
		publish(user1, "블랙 타이 니트 룩", List.of(Season.SPRING, Season.FALL), List.of(Style.FORMAL, Style.DANDY), TOP2, BOTTOM3, SHOES, TIE);
		publish(user2, "머플러 겨울 코디", List.of(Season.WINTER), List.of(Style.MINIMAL, Style.CASUAL), TOP2, BOTTOM3, SHOES2, MUFFLER);
		publish(user1, "맨투맨에 머플러", List.of(Season.FALL, Season.WINTER), List.of(Style.CASUAL, Style.STREET), TOP, BOTTOM, SHOES, MUFFLER);
		publish(user2, "태그 티와 셀비지 데님", List.of(Season.SPRING, Season.SUMMER), List.of(Style.STREET, Style.CASUAL), TOP3, BOTTOM4, SHOES2);
		publish(user1, "고딕 맨투맨 데님 룩", List.of(Season.FALL, Season.WINTER), List.of(Style.STREET, Style.VINTAGE), TOP4, BOTTOM4, SHOES2);
		publish(user2, "네이비 맨투맨에 워크 팬츠", List.of(Season.SPRING, Season.FALL), List.of(Style.CASUAL, Style.MINIMAL), TOP4, BOTTOM3, SHOES2);
		publish(user1, "태그 티 여름 데님", List.of(Season.SUMMER), List.of(Style.CASUAL, Style.VINTAGE), TOP3, BOTTOM4, SHOES);
		publish(user2, "태그 티와 워크 팬츠", List.of(Season.SPRING, Season.SUMMER), List.of(Style.CASUAL, Style.MINIMAL), TOP3, BOTTOM3, SHOES);
		publish(user2, "고딕 맨투맨과 머플러", List.of(Season.WINTER), List.of(Style.STREET, Style.CASUAL), TOP4, BOTTOM3, SHOES2, MUFFLER);
	}

	private void publish(User owner, String title, List<Season> seasons, List<Style> styles, DemoProduct... products) {
		if (outfits.findByOwnerIdOrderByIdDesc(owner.getId()).stream().anyMatch(o -> o.getTitle().equals(title))) {
			return;
		}
		List<OutfitItemRequest> items = Arrays.stream(products).map(DemoProduct::toOutfitItem).toList();
		Outfit outfit = outfitService.create(owner, new OutfitRequest(title, items, seasons, styles, List.of(Gender.MALE, Gender.FEMALE)));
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
