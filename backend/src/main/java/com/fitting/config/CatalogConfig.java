package com.fitting.config;

import java.net.http.HttpClient;
import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import com.fitting.catalog.ImageProxyProperties;
import com.fitting.catalog.NaverProperties;
import com.fitting.catalog.NaverShopClient;

@Configuration
@EnableConfigurationProperties({ NaverProperties.class, ImageProxyProperties.class, SeedProperties.class })
public class CatalogConfig {

	/** Short timeouts: a slow Naver must not make the whole page wait; the service falls back to demo items. */
	@Bean
	NaverShopClient naverShopClient(NaverProperties properties) {
		JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
				HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
		factory.setReadTimeout(Duration.ofSeconds(5));
		return new NaverShopClient(RestClient.builder().requestFactory(factory), properties);
	}
}
