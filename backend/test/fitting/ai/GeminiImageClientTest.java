package fitting.ai;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.Base64;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import fitting.common.ApiException.UpstreamException;
import fitting.ai.GeminiImageClient.GeminiProperties;

/**
 * Pins what we ASSUME about the Gemini image API (generateContent with inline images, API key header, answer with an
 * inlineData image part). Checked against the public docs only; verify with a real key (see README).
 */
class GeminiImageClientTest {

	static final byte[] RESULT = { 1, 2, 3, 4 };
	static final String RESULT_B64 = Base64.getEncoder().encodeToString(RESULT);

	final RestClient.Builder builder = RestClient.builder();
	final MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
	final GeminiImageClient client = new GeminiImageClient(builder,
			new GeminiProperties("k-123", "model-x", "https://gemini.test", 5, 100));

	@Test
	void generate_sendsKeyPromptAndImages_andParsesImage() {
		byte[] top = { 9, 9 };
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andExpect(method(HttpMethod.POST))
				.andExpect(header("x-goog-api-key", "k-123"))
				.andExpect(content().string(containsString("make a photo")))
				.andExpect(content().string(containsString("TOP")))
				.andExpect(content().string(containsString(Base64.getEncoder().encodeToString(top))))
				.andExpect(content().string(containsString("image/png")))
				.andExpect(content().string(containsString("\"IMAGE\"")))
				.andRespond(withSuccess("""
						{"candidates":[{"content":{"parts":[
						  {"text":"here you go"},
						  {"inlineData":{"mimeType":"image/png","data":"%s"}}]}}]}""".formatted(RESULT_B64),
						MediaType.APPLICATION_JSON));

		GeminiImageClient.GeneratedImage image = client.generate("make a photo",
				List.of(new GeminiImageClient.InputImage("TOP", top, "image/png")));

		assertThat(image.bytes()).isEqualTo(RESULT);
		assertThat(image.mimeType()).isEqualTo("image/png");
		server.verify();
	}

	@Test
	void generate_answerWithoutImage_throwsUpstream() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"sorry\"}]}}]}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class);
	}

	@Test
	void generate_imageThatIsNotBase64_throwsUpstream_notAServerError() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[{\"inlineData\":{\"mimeType\":\"image/png\",\"data\":\"@ base64@@\"}}]}}]}",
						MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class);
	}

	@Test
	void generate_blockedPrompt_throwsUpstreamMentioningReason() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withSuccess("{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}", MediaType.APPLICATION_JSON));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("SAFETY");
	}

	@Test
	void generate_upstreamServerError_throwsUpstream() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class);
	}

	@Test
	void generate_upstreamRateLimited_throwsUpstreamWithRetryHint() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class)
				.hasMessageContaining("잠시 후");
	}

	@Test
	void generate_errorMessageNeverContainsTheApiKey() {
		server.expect(requestTo("https://gemini.test/v1/models/model-x:generateContent"))
				.andRespond(withStatus(HttpStatus.UNAUTHORIZED));

		assertThatThrownBy(() -> client.generate("p", List.of())).isInstanceOf(UpstreamException.class)
				.satisfies(e -> assertThat(e.getMessage()).doesNotContain("k-123"));
	}
}
