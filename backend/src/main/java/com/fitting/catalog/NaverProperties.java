package com.fitting.catalog;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.naver.*: credentials from the Naver Developers console. Empty means "not configured": demo items are used. */
@ConfigurationProperties(prefix = "app.naver")
public record NaverProperties(String clientId, String clientSecret, String baseUrl) {

	static final String DEFAULT_BASE_URL = "https://openapi.naver.com";

	public boolean isConfigured() {
		return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
	}

	public String baseUrlOrDefault() {
		return baseUrl == null || baseUrl.isBlank() ? DEFAULT_BASE_URL : baseUrl;
	}
}
