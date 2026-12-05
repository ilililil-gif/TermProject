package com.fitting.catalog;

import java.util.List;

import org.springframework.web.client.RestClient;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/**
 * The only place that knows the Naver Shopping search API's shape. Assumed (not yet verified against the
 * official docs, see NaverShopClientTest): GET {base}/v1/search/shop.json?query=&display= with headers
 * X-Naver-Client-Id / X-Naver-Client-Secret, answering {"items":[{title, link, image, lprice, productId, ...}]}
 * where title may contain HTML tags such as {@code <b>}.
 */
public class NaverShopClient {

	@JsonIgnoreProperties(ignoreUnknown = true)
	public record NaverItem(String title, String link, String image, String lprice, String productId) {
	}

	@JsonIgnoreProperties(ignoreUnknown = true)
	record NaverResponse(List<NaverItem> items) {
	}

	private final RestClient client;
	private final NaverProperties properties;

	public NaverShopClient(RestClient.Builder builder, NaverProperties properties) {
		this.properties = properties;
		this.client = builder.baseUrl(properties.baseUrlOrDefault()).build();
	}

	/** Throws a RuntimeException on any HTTP or parsing failure; the caller decides what to do about it. */
	public List<NaverItem> search(String query, int display) {
		NaverResponse response = client.get()
				.uri(uri -> uri.path("/v1/search/shop.json")
						.queryParam("query", "{query}")
						.queryParam("display", "{display}")
						.build(query, display))
				.header("X-Naver-Client-Id", properties.clientId())
				.header("X-Naver-Client-Secret", properties.clientSecret())
				.retrieve()
				.body(NaverResponse.class);
		return response == null || response.items() == null ? List.of() : response.items();
	}
}
