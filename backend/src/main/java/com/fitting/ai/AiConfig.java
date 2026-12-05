package com.fitting.ai;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

@Configuration
@EnableConfigurationProperties(GeminiProperties.class)
public class AiConfig {

	/** Image generation is slow: 60 s read timeout (the service then answers 502 and the screen falls back). */
	@Bean
	GeminiImageClient geminiImageClient(GeminiProperties properties) {
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
				HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
		factory.setReadTimeout(Duration.ofSeconds(60));
		return new GeminiImageClient(RestClient.builder().requestFactory(factory), properties);
	}

	/** "Today" for the daily limit is the server's local day. */
	@Bean
	Clock clock() {
		return Clock.systemDefaultZone();
	}
}
