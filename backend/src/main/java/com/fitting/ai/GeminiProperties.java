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

	public boolean isConfigured() {
		return apiKey != null && !apiKey.isBlank();
	}

	public String modelOrDefault() {
		return model == null || model.isBlank() ? DEFAULT_MODEL : model;
	}

	public String baseUrlOrDefault() {
		return baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl;
	}

	public int dailyLimitOrDefault() {
		return dailyLimit == null || dailyLimit < 0 ? DEFAULT_DAILY_LIMIT : dailyLimit;
	}
}
