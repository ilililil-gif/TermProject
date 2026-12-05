package com.fitting.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * app.gemini.*: the AI preview is switched on by giving an API key (GEMINI_API_KEY); without one the endpoint answers
 * 503 and the screen disables the button. Model and base URL have defaults; the daily limit protects the paid quota.
 */
@ConfigurationProperties(prefix = "app.gemini")
public record GeminiProperties(String apiKey, String model, String baseUrl, Integer dailyLimit) {

	static final String DEFAULT_MODEL = "gemini-nano-banana-2.1";
	static final String DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com";
	static final int DEFAULT_DAILY_LIMIT = 5;

	/** Blank or missing settings fall back to the defaults once, so callers just read the accessors. */
	public GeminiProperties {
		model = model == null || model.isBlank() ? DEFAULT_MODEL : model;
		baseUrl = baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl;
		dailyLimit = dailyLimit == null || dailyLimit < 0 ? DEFAULT_DAILY_LIMIT : dailyLimit;
	}

	public boolean isConfigured() {
		return apiKey != null && !apiKey.isBlank();
	}

}
