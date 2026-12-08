package fitting.ai;

import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import fitting.ai.GeminiImageClient.GeminiProperties;

@Configuration
@EnableConfigurationProperties(GeminiProperties.class)
public class AiConfig {

	/**
	 * Plain HttpURLConnection on purpose. The JDK HttpClient's read timeout caps the WHOLE exchange, so on a slow network
	 * the stream was closed while the multi-MB image was still arriving ("IOException: closed") after Google had already
	 * charged for it. Here the read timeout is per read: generating may take up to 120 s before the first byte, and a
	 * slow but moving download is never cut. On timeout the service answers 502 and the screen falls back.
	 */
	@Bean
	GeminiImageClient geminiImageClient(GeminiProperties properties) {
		SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
		factory.setConnectTimeout(Duration.ofSeconds(5));
		factory.setReadTimeout(Duration.ofSeconds(120));
		return new GeminiImageClient(RestClient.builder().requestFactory(factory), properties);
	}
}
