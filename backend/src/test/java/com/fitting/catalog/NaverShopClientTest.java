package com.fitting.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

/**
 * Pins down what we ASSUME about the Naver Shopping search API (endpoint, auth headers, response fields).
 * The official docs could not be fetched while writing this; verify with real keys (see README).
 */
class NaverShopClientTest {

	static final String BODY = """
			{"lastBuildDate":"x","total":2,"start":1,"display":2,"items":[
			 {"title":"<b>린넨</b> 셔츠","link":"https://shop.example.com/p/1","image":"https://shopping-phinf.pstatic.net/a.jpg",
			  "lprice":"29900","hprice":"","mallName":"몰","productId":"111","productType":"1","brand":"b","maker":"m",
			  "category1":"패션의류","category2":"남성의류","category3":"셔츠","category4":""},
			 {"title":"반팔 티","link":"https://shop.example.com/p/2","image":"https://shopping-phinf.pstatic.net/b.jpg",
			  "lprice":"","productId":"222","unknownField":"ignored"}
			]}""";

	@Test
	void search_sendsAuthHeadersAndParsesItems() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		NaverProperties props = new NaverProperties("my-id", "my-secret", "https://openapi.naver.com");
		server.expect(requestTo(startsWith("https://openapi.naver.com/v1/search/shop.json")))
				.andExpect(requestTo(containsString("display=20")))
				.andExpect(method(HttpMethod.GET))
				.andExpect(header("X-Naver-Client-Id", "my-id"))
				.andExpect(header("X-Naver-Client-Secret", "my-secret"))
				.andRespond(withSuccess(BODY, MediaType.APPLICATION_JSON));

		List<NaverShopClient.NaverItem> items = new NaverShopClient(builder, props).search("린넨 셔츠", 20);

		server.verify();
		assertThat(items).hasSize(2);
		assertThat(items.get(0).title()).isEqualTo("<b>린넨</b> 셔츠");
		assertThat(items.get(0).image()).isEqualTo("https://shopping-phinf.pstatic.net/a.jpg");
		assertThat(items.get(0).lprice()).isEqualTo("29900");
		assertThat(items.get(0).productId()).isEqualTo("111");
		assertThat(items.get(1).lprice()).isEmpty();
	}

	@Test
	void search_httpError_throws() {
		RestClient.Builder builder = RestClient.builder();
		MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
		server.expect(requestTo(startsWith("https://openapi.naver.com/")))
				.andRespond(withStatus(HttpStatus.UNAUTHORIZED).contentType(MediaType.APPLICATION_JSON)
						.body("{\"errorMessage\":\"Authentication failed\",\"errorCode\":\"024\"}"));
		NaverShopClient client = new NaverShopClient(builder, new NaverProperties("id", "wrong", "https://openapi.naver.com"));

		assertThatThrownBy(() -> client.search("셔츠", 20)).isInstanceOf(RuntimeException.class);
	}

	@Test
	void isConfigured_requiresBothIdAndSecret() {
		assertThat(new NaverProperties("id", "secret", null).isConfigured()).isTrue();
		assertThat(new NaverProperties("", "secret", null).isConfigured()).isFalse();
		assertThat(new NaverProperties("id", null, null).isConfigured()).isFalse();
		assertThat(new NaverProperties(null, null, null).isConfigured()).isFalse();
	}
}
