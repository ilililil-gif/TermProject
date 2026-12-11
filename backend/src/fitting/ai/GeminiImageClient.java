package fitting.ai;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import fitting.common.ApiException.UpstreamException;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * The only place that knows the Gemini image API's shape: POST {base}/v1/models/{model}:generateContent with the key
 * in the x-goog-api-key header, text and inline_data parts in, an inlineData image part out. The key never appears in
 * a message or log line; every failure becomes an UpstreamException (502) with a user-readable text.
 */
public class GeminiImageClient {

	private static final Logger log = LoggerFactory.getLogger(GeminiImageClient.class);

	public record InputImage(String label, byte[] bytes, String mimeType) {
	}

	public record GeneratedImage(byte[] bytes, String mimeType) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record InlineData(String mimeType, String data) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Part(String text, @JsonAlias("inline_data") InlineData inlineData) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Content(List<Part> parts) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Candidate(Content content, String finishReason) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record PromptFeedback(String blockReason) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record Response(List<Candidate> candidates, PromptFeedback promptFeedback) {
	}

	private final RestClient client;
	private final GeminiProperties properties;

	public GeminiImageClient(RestClient.Builder builder, GeminiProperties properties) {
		this.properties = properties;
		this.client = builder.baseUrl(properties.baseUrl()).build();
	}

	public GeneratedImage generate(String prompt, List<InputImage> images) {
		List<Object> parts = new ArrayList<>();
		parts.add(Map.of("text", prompt));
		for (InputImage image : images) {
			parts.add(Map.of("text", image.label()));
			parts.add(Map.of("inline_data",
					Map.of("mime_type", image.mimeType(), "data", Base64.getEncoder().encodeToString(image.bytes()))));
		}
		Map<String, Object> body = Map.of("contents", List.of(Map.of("parts", parts)),
				"generationConfig", Map.of("responseModalities", List.of("TEXT", "IMAGE")));

		Response response;
		long started = System.currentTimeMillis();
		log.info("Gemini request sent: model={} images={}", properties.model(), images.size());
		try {
			response = client.post()
					.uri("/v1/models/{model}:generateContent", properties.model())
					.header("x-goog-api-key", properties.apiKey())
					.body(body)
					.retrieve()
					.body(Response.class);
			log.info("Gemini answered in {} ms", System.currentTimeMillis() - started);
		} catch (RestClientResponseException e) {
			// The reason (quota, billing, bad model name) is only in Google's body; keep it in the server log, never in the response.
			log.warn("Gemini request failed: status={} body={}", e.getStatusCode().value(), e.getResponseBodyAsString());
			if (e.getStatusCode().value() == 429) {
				throw new UpstreamException("AI 서비스 사용량이 많습니다. 잠시 후 다시 시도해 주세요.");
			}
			throw new UpstreamException("AI 체형 피팅에 실패했습니다. (상태 코드 " + e.getStatusCode().value() + ")");
		} catch (ResourceAccessException e) {
			throw new UpstreamException("AI 서비스가 응답하지 않습니다. 잠시 후 다시 시도해 주세요.");
		} catch (RuntimeException e) {
			// The key travels only in the request header, so the exception (about the request or Google's answer) cannot hold it.
			log.warn("Gemini response could not be handled", e);
			throw new UpstreamException("AI 서비스의 응답을 처리하지 못했습니다.");
		}
		return extractImage(response);
	}

	private static GeneratedImage extractImage(Response response) {
		if (response == null) {
			throw new UpstreamException("AI 서비스의 응답이 비어 있습니다.");
		}
		if (response.promptFeedback() != null && response.promptFeedback().blockReason() != null) {
			throw new UpstreamException("AI 서비스가 요청을 거절했습니다. (" + response.promptFeedback().blockReason() + ")");
		}
		if (response.candidates() != null) {
			for (Candidate candidate : response.candidates()) {
				if (candidate.content() == null || candidate.content().parts() == null) {
					continue;
				}
				for (Part part : candidate.content().parts()) {
					InlineData data = part.inlineData();
					if (data != null && data.data() != null && !data.data().isBlank()) {
						String type = data.mimeType() == null || data.mimeType().isBlank() ? "image/png" : data.mimeType();
						try {
							return new GeneratedImage(Base64.getDecoder().decode(data.data()), type);
						} catch (IllegalArgumentException e) {
							throw new UpstreamException("AI 서비스의 응답을 처리하지 못했습니다.");
						}
					}
				}
			}
		}
		throw new UpstreamException("AI 서비스가 이미지를 만들지 못했습니다. 다시 시도해 주세요.");
	}

	/**
	 * app.gemini.*: the AI preview is switched on by giving an API key (GEMINI_API_KEY); without one the endpoint answers
	 * 503 and the screen disables the button. Model and base URL have defaults; the daily limit protects the paid quota.
	 */
	@ConfigurationProperties(prefix = "app.gemini")
	public record GeminiProperties(String apiKey, String model, String baseUrl, Integer dailyLimit, Integer totalDailyLimit) {

		static final String DEFAULT_MODEL = "gemini-nano-banana-2.1";
		static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com";
		static final int DEFAULT_DAILY_LIMIT = 5;
		static final int DEFAULT_TOTAL_DAILY_LIMIT = 100;

		/** Blank or missing settings fall back to the defaults once, so callers just read the accessors. */
		public GeminiProperties {
			model = model == null || model.isBlank() ? DEFAULT_MODEL : model;
			baseUrl = baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl;
			dailyLimit = dailyLimit == null || dailyLimit < 0 ? DEFAULT_DAILY_LIMIT : dailyLimit;
			totalDailyLimit = totalDailyLimit == null || totalDailyLimit < 0 ? DEFAULT_TOTAL_DAILY_LIMIT : totalDailyLimit;
		}

		public boolean isConfigured() {
			return apiKey != null && !apiKey.isBlank();
		}

	}
}
