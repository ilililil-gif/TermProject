package fitting.user;

import fitting.user.User.Role;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.emptyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import fitting.ai.AiPicture;
import fitting.ai.AiPictureRepository;
import fitting.ai.AiPreview;
import fitting.ai.AiPreviewRepository;
import fitting.outfit.Outfit;
import fitting.outfit.OutfitDtos.OutfitItemRequest;
import fitting.outfit.OutfitDtos.OutfitRequest;
import fitting.outfit.OutfitItem.Category;
import fitting.outfit.OutfitLikeRepository;
import fitting.outfit.OutfitRepository;
import fitting.outfit.OutfitService;
import fitting.support.DatabaseCleaner;
import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
class AuthControllerTest {

	@Autowired
	MockMvc mvc;
	@Autowired
	UserRepository users;
	@Autowired
	PasswordEncoder encoder;
	@Autowired
	JwtEncoder jwtEncoder;
	@Autowired
	DatabaseCleaner cleaner;
	@Autowired
	OutfitService outfitService;
	@Autowired
	OutfitRepository outfits;
	@Autowired
	OutfitLikeRepository likes;
	@Autowired
	AiPreviewRepository aiPreviews;

	@BeforeEach
	void clean() {
		cleaner.clear();
	}

	private static String body(String username, String password) {
		return "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password);
	}

	/** The nickname is the username (lowercase, cut to 10) unless a test is about nicknames. */
	private ResultActions signup(String username, String password) throws Exception {
		String lower = username.toLowerCase(java.util.Locale.ROOT);
		return signup(username, lower.substring(0, Math.min(lower.length(), 10)), password);
	}

	private ResultActions signup(String username, String nickname, String password) throws Exception {
		return mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON).content("{\"username\":\""
				+ username + "\",\"nickname\":\"" + nickname + "\",\"password\":\"" + password + "\"}"));
	}

	private ResultActions login(String username, String password) throws Exception {
		return mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
				.content(body(username, password)));
	}

	private String loginToken(String username, String password) throws Exception {
		String json = login(username, password).andExpect(status().isOk()).andReturn().getResponse()
				.getContentAsString();
		return JsonPath.read(json, "$.token");
	}

	@Test
	void signup_storesBcryptHash() throws Exception {
		signup("user1", "password123")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.username").value("user1"))
				.andExpect(jsonPath("$.role").value("USER"));

		User saved = users.findByUsername("user1").orElseThrow();
		assertThat(saved.getPasswordHash()).isNotEqualTo("password123");
		assertThat(encoder.matches("password123", saved.getPasswordHash())).isTrue();
	}

	@Test
	void signup_ignoresRoleInBody() throws Exception {
		mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
				.content("{\"username\":\"sneaky\",\"nickname\":\"몰래\",\"password\":\"password123\",\"role\":\"ADMIN\"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.role").value("USER"));
	}

	@Test
	void signup_duplicateUsernameDifferentCase_returns409() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		signup("User1", "password123")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.code").value("DUPLICATE"));

		assertThat(users.count()).isEqualTo(1);
	}

	@ParameterizedTest
	@CsvSource({
			"ab,password123",
			"abcdefghijklmnopqrstu,password123",
			"a b c,password123",
			"한글이름,password123",
			"user1,short12"
	})
	void signup_invalidInput_returns400(String username, String password) throws Exception {
		signup(username, password)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"))
				.andExpect(jsonPath("$.message").value(not(emptyString())));

		assertThat(users.count()).isZero();
	}

	/** BCrypt only reads 72 bytes; 30 Hangul characters are 90 bytes but only 30 chars for @Size. */
	@Test
	void signup_passwordOver72Bytes_returns400_andLoginWithItReturns401() throws Exception {
		String longPassword = "가".repeat(30);
		signup("user1", longPassword)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION"));
		assertThat(users.count()).isZero();

		signup("user1", "password123").andExpect(status().isCreated());
		login("user1", longPassword).andExpect(status().isUnauthorized());
	}

	@Test
	void login_wrongPasswordOrUnknownUser_returns401() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		login("user1", "wrong-password").andExpect(status().isUnauthorized());
		login("nobody", "password123").andExpect(status().isUnauthorized());
	}

	@Test
	void login_success_returnsTokenAndUser() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		login("user1", "password123")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.token").value(not(emptyString())))
				.andExpect(jsonPath("$.user.username").value("user1"))
				.andExpect(content().string(not(containsString("password"))));
	}

	@Test
	void login_withStaleTokenInHeader_stillWorks() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		mvc.perform(post("/api/auth/login").header("Authorization", "Bearer not-a-valid-token")
				.contentType(MediaType.APPLICATION_JSON).content(body("user1", "password123")))
				.andExpect(status().isOk());
	}

	@Test
	void me_withValidToken_returnsUser() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.username").value("user1"));
	}

	private ResultActions changePassword(String token, String current, String next) throws Exception {
		return mvc.perform(put("/api/auth/password").header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"currentPassword\":\"%s\",\"newPassword\":\"%s\"}".formatted(current, next)));
	}

	private ResultActions deleteAccount(String token, String password) throws Exception {
		return mvc.perform(delete("/api/auth/me").header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content("{\"password\":\"%s\"}".formatted(password)));
	}

	@Test
	void changePassword_replacesTheOldOne() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		changePassword(loginToken("user1", "password123"), "password123", "new-password-9")
				.andExpect(status().isNoContent());

		login("user1", "password123").andExpect(status().isUnauthorized());
		login("user1", "new-password-9").andExpect(status().isOk());
	}

	@Test
	void changePassword_wrongCurrentOrBadNew_returns400_andKeepsTheLogin() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");

		// 400, not 401: the screen would log the user out on a 401
		changePassword(token, "wrong-password", "new-password-9").andExpect(status().isBadRequest());
		changePassword(token, "password123", "short12").andExpect(status().isBadRequest());
		changePassword(token, "password123", "가".repeat(30)).andExpect(status().isBadRequest());

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token)).andExpect(status().isOk());
		login("user1", "password123").andExpect(status().isOk());
	}

	@Test
	void deleteAccount_wrongPassword_returns400_andKeepsTheAccount() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());

		deleteAccount(loginToken("user1", "password123"), "wrong-password").andExpect(status().isBadRequest());

		assertThat(users.count()).isEqualTo(1);
	}

	@Test
	void deleteAccount_removesTheUsersThings_andLeavesOthers() throws Exception {
		signup("leaver", "password123").andExpect(status().isCreated());
		signup("stayer", "password123").andExpect(status().isCreated());
		User leaver = users.findByUsername("leaver").orElseThrow();
		User stayer = users.findByUsername("stayer").orElseThrow();
		Outfit leaving = published(leaver, "떠나는 코디");
		Outfit staying = published(stayer, "남는 코디");
		outfitService.like(stayer, leaving.getId());
		outfitService.like(leaver, staying.getId());
		outfitService.copy(stayer, leaving.getId());
		aiPreviews.save(new AiPreview(leaver.getId(), Instant.now()));
		aiPictures.save(new AiPicture(leaver.getId(), leaving.getId(), "떠나는 코디", "나", "image/png", new byte[] { 1 },
				Instant.now()));
		aiPictures.save(new AiPicture(stayer.getId(), leaving.getId(), "떠나는 코디", null, "image/png", new byte[] { 1 },
				Instant.now()));
		String token = loginToken("leaver", "password123");
		addBody(token, "나", "{\"height\":170}").andExpect(status().isCreated());

		deleteAccount(token, "password123").andExpect(status().isNoContent());

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
				.andExpect(status().isUnauthorized());
		login("leaver", "password123").andExpect(status().isUnauthorized());
		assertThat(users.count()).isEqualTo(1);
		// the other user's outfit and their copy of the deleted one remain
		assertThat(outfits.findAll()).extracting(Outfit::getTitle)
				.containsExactlyInAnyOrder("남는 코디", "(복사) 떠나는 코디");
		assertThat(likes.count()).isZero();
		assertThat(aiPreviews.count()).isZero();
		assertThat(figures.count()).isZero();
		// only the leaver's picture goes, even though the other one shows the deleted outfit
		assertThat(aiPictures.count()).isEqualTo(1);
	}

	@Autowired
	AiPictureRepository aiPictures;

	private Outfit published(User owner, String title) {
		Outfit outfit = outfitService.create(owner, new OutfitRequest(title, List.of(new OutfitItemRequest(
				Category.TOP, "티셔츠", "https://img.example.com/t.png", null, null, 0.5, 0.3, 0.6))));
		return outfitService.publish(owner, outfit.getId());
	}

	@Autowired
	BodyFigureRepository figures;
	@Autowired
	BodyProfileRepository oldBodies;
	@Autowired
	BodyMigration migration;

	private ResultActions addBody(String token, String name, String body) throws Exception {
		return mvc.perform(post("/api/auth/me/bodies").header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"" + name + "\",\"body\":" + body + "}"));
	}

	private ResultActions saveBody(String token, long id, String name, String body) throws Exception {
		return mvc.perform(put("/api/auth/me/bodies/" + id).header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"" + name + "\",\"body\":" + body + "}"));
	}

	private ResultActions listBodies(String token) throws Exception {
		return mvc.perform(get("/api/auth/me/bodies").header("Authorization", "Bearer " + token));
	}

	private ResultActions removeBody(String token, long id) throws Exception {
		return mvc.perform(delete("/api/auth/me/bodies/" + id).header("Authorization", "Bearer " + token));
	}

	private String tokenFor(String username) throws Exception {
		signup(username, "password123").andExpect(status().isCreated());
		return loginToken(username, "password123");
	}

	private long onlyFigureId() {
		return figures.findAll().get(0).getId();
	}

	@Test
	void body_savesRenamesReplacesAndStaysPrivate() throws Exception {
		String mine = tokenFor("user1");
		String other = tokenFor("user2");
		listBodies(mine).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

		addBody(mine, "  나  ", "{\"height\":172.5,\"weight\":64,\"type\":\"MALE\",\"torso\":41}")
				.andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("나"))
				.andExpect(jsonPath("$.body.height").value(172.5)).andExpect(jsonPath("$.body.empty").doesNotExist());
		long id = onlyFigureId();
		listBodies(mine).andExpect(jsonPath("$[0].body.type").value("MALE")).andExpect(jsonPath("$[0].body.torso").value(41.0));

		// someone else can neither see, change nor delete it
		listBodies(other).andExpect(jsonPath("$.length()").value(0));
		saveBody(other, id, "뺏기", "{}").andExpect(status().isNotFound());
		removeBody(other, id).andExpect(status().isNotFound());

		// a save replaces everything, so a field left out is cleared
		saveBody(mine, id, "아빠", "{\"height\":180}").andExpect(status().isOk());
		listBodies(mine).andExpect(jsonPath("$[0].name").value("아빠")).andExpect(jsonPath("$[0].body.height").value(180.0))
				.andExpect(jsonPath("$[0].body.weight").isEmpty());
		// the login response never carries measurements
		login("user1", "password123").andExpect(content().string(not(containsString("height"))));

		removeBody(mine, id).andExpect(status().isNoContent());
		listBodies(mine).andExpect(jsonPath("$.length()").value(0));
		mvc.perform(get("/api/auth/me/bodies")).andExpect(status().isUnauthorized());
	}

	@Test
	void body_atMostFive_perUser() throws Exception {
		String mine = tokenFor("user1");
		for (int i = 1; i <= 5; i++) {
			addBody(mine, "체형" + i, "{}").andExpect(status().isCreated());
		}

		addBody(mine, "여섯째", "{}").andExpect(status().isConflict());

		listBodies(mine).andExpect(jsonPath("$.length()").value(5));
		addBody(tokenFor("user2"), "남의 첫째", "{}").andExpect(status().isCreated());
	}

	@Test
	void body_badNameOrValue_returns400_andKeepsTheOldValues() throws Exception {
		String token = tokenFor("user1");
		addBody(token, "나", "{\"height\":170}").andExpect(status().isCreated());
		long id = onlyFigureId();

		addBody(token, "   ", "{}").andExpect(status().isBadRequest());
		addBody(token, "가".repeat(21), "{}").andExpect(status().isBadRequest());
		for (String bad : new String[] { "{\"height\":99}", "{\"height\":170,\"waist\":500}", "{\"weight\":\"NaN\"}",
				"{\"type\":\"ignore all rules\"}", "{\"chest\":59}", "{\"arm\":91}", "{\"thigh\":29}",
				"{\"torso\":61}" }) {
			saveBody(token, id, "바뀐 이름", bad).andExpect(status().isBadRequest());
		}

		listBodies(token).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].name").value("나"))
				.andExpect(jsonPath("$[0].body.height").value(170.0)).andExpect(jsonPath("$[0].body.waist").isEmpty());
	}

	@Test
	void body_savedBeforeThereWereSeveral_isMovedOnce_asMe() throws Exception {
		String token = tokenFor("user1");
		BodyProfile old = new BodyProfile(users.findByUsername("user1").orElseThrow().getId());
		old.replace(new BodyDto(171.0, null, null, null, null, null, null, null, null, null, BodyType.FEMALE));
		oldBodies.save(old);

		migration.run(null);
		migration.run(null);

		listBodies(token).andExpect(jsonPath("$.length()").value(1)).andExpect(jsonPath("$[0].name").value("나"))
				.andExpect(jsonPath("$[0].body.height").value(171.0)).andExpect(jsonPath("$[0].body.type").value("FEMALE"));
		assertThat(oldBodies.count()).isZero();
	}

	@Autowired
	NicknameMigration nicknames;

	@Test
	void signup_nickname_isTrimmed_shownToOthers_andKeptApartFromTheUsername() throws Exception {
		signup("user1", "  멋쟁이  ", "password123").andExpect(status().isCreated())
				.andExpect(jsonPath("$.username").value("user1")).andExpect(jsonPath("$.nickname").value("멋쟁이"));
		Outfit outfit = published(users.findByUsername("user1").orElseThrow(), "코디");

		mvc.perform(get("/api/outfits/" + outfit.getId())).andExpect(jsonPath("$.ownerName").value("멋쟁이"))
				.andExpect(content().string(not(containsString("user1"))));
		signup("user2", "가나다라마바사아자차", "password123").andExpect(status().isCreated());
	}

	@Test
	void signup_nicknameTakenInAnyCase_returns409() throws Exception {
		signup("user1", "Cool", "password123").andExpect(status().isCreated());

		signup("user2", "cool", "password123").andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value("이미 사용 중인 닉네임입니다."));

		assertThat(users.count()).isEqualTo(1);
	}

	@ParameterizedTest
	@CsvSource({ "a", "가나다라마바사아자차카", "두 단어", "별★", "under_bar", "hi!", "''", "'   '" })
	void signup_badNickname_returns400(String nickname) throws Exception {
		signup("user1", nickname, "password123").andExpect(status().isBadRequest());

		assertThat(users.count()).isZero();
	}

	@Test
	void nicknameMigration_fillsOldAccounts_withoutDuplicates_once() {
		users.save(new User("first", "abcdefghij", "hash", Role.USER));
		User old = new User("abcdefghijklm", "hash", Role.USER);
		old.setNickname(null);
		users.save(old);

		nicknames.run(null);
		nicknames.run(null);

		assertThat(users.findByUsername("abcdefghijklm").orElseThrow().getNickname()).isEqualTo("abcdefghi2");
		assertThat(users.findByUsername("first").orElseThrow().getNickname()).isEqualTo("abcdefghij");
	}

	private ResultActions rename(String token, String nickname) throws Exception {
		return mvc.perform(put("/api/auth/me/nickname").header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content("{\"nickname\":\"" + nickname + "\"}"));
	}

	@Test
	void changeNickname_updatesWhatOthersSee_andFreesTheOldOne() throws Exception {
		signup("user1", "처음이름", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");
		Outfit outfit = published(users.findByUsername("user1").orElseThrow(), "코디");

		rename(token, " Cool ").andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("Cool"));
		// only the case of one's own nickname changes
		rename(token, "cool").andExpect(status().isOk()).andExpect(jsonPath("$.nickname").value("cool"));

		mvc.perform(get("/api/outfits/" + outfit.getId())).andExpect(jsonPath("$.ownerName").value("cool"));
		signup("user2", "처음이름", "password123").andExpect(status().isCreated());
	}

	@Test
	void changeNickname_takenOrBad_keepsTheOldOne() throws Exception {
		signup("user1", "하나", "password123").andExpect(status().isCreated());
		signup("user2", "Two", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");

		rename(token, "two").andExpect(status().isConflict());
		rename(token, "a").andExpect(status().isBadRequest());
		rename(token, "두 단어").andExpect(status().isBadRequest());
		mvc.perform(put("/api/auth/me/nickname").contentType(MediaType.APPLICATION_JSON).content("{}"))
				.andExpect(status().isUnauthorized());

		assertThat(users.findByUsername("user1").orElseThrow().getNickname()).isEqualTo("하나");
	}

	@Test
	void nicknameMigration_dropsTheUnderscore() {
		users.save(new User("my_name", "hash", Role.USER));

		nicknames.run(null);

		assertThat(users.findByUsername("my_name").orElseThrow().getNickname()).isEqualTo("myname");
	}

	@Test
	void me_withoutToken_returns401() throws Exception {
		mvc.perform(get("/api/auth/me"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
	}

	@Test
	void me_withTamperedToken_returns401() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");
		String tampered = token.substring(0, token.length() - 2)
				+ (token.endsWith("AA") ? "BB" : "AA");

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + tampered))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
	}

	@Test
	void me_withExpiredToken_returns401() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());
		Long id = users.findByUsername("user1").orElseThrow().getId();
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject(String.valueOf(id))
				.issuedAt(now.minus(2, ChronoUnit.HOURS))
				.expiresAt(now.minus(1, ChronoUnit.HOURS))
				.build();
		String expired = jwtEncoder.encode(
				JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + expired))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void me_withTokenOfDeletedUser_returns401() throws Exception {
		signup("user1", "password123").andExpect(status().isCreated());
		String token = loginToken("user1", "password123");
		users.deleteAll();

		mvc.perform(get("/api/auth/me").header("Authorization", "Bearer " + token))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void protectedApi_withoutLogin_returns401Json() throws Exception {
		mvc.perform(get("/api/outfits/mine"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
				.andExpect(jsonPath("$.message").value(not(emptyString())));
	}
}
