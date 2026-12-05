package com.fitting.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.emptyString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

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

import com.fitting.support.DatabaseCleaner;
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

	@BeforeEach
	void clean() {
		cleaner.clear();
	}

	private static String body(String username, String password) {
		return "{\"username\":\"%s\",\"password\":\"%s\"}".formatted(username, password);
	}

	private ResultActions signup(String username, String password) throws Exception {
		return mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
				.content(body(username, password)));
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
				.content("{\"username\":\"sneaky\",\"password\":\"password123\",\"role\":\"ADMIN\"}"))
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
