package fitting.catalog;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import fitting.common.ApiException.UpstreamException;

@Component
public class JdkImageFetcher implements ImageFetcher {

	private static final Logger log = LoggerFactory.getLogger(JdkImageFetcher.class);

	// Redirects are never followed: a redirect could lead from an allowed host to an internal address.
	private final HttpClient client = HttpClient.newBuilder()
			.followRedirects(HttpClient.Redirect.NEVER)
			.connectTimeout(Duration.ofSeconds(3))
			.build();

	@Override
	public Response fetch(URI uri, int maxBytes) {
		HttpRequest request = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(8)).GET().build();
		try {
			HttpResponse<InputStream> response = client.send(request, HttpResponse.BodyHandlers.ofInputStream());
			try (InputStream in = response.body()) {
				byte[] body = in.readNBytes(maxBytes + 1);
				return new Response(response.statusCode(), response.headers().firstValue("Content-Type").orElse(""), body);
			}
		} catch (InterruptedException e) {
			Thread.currentThread().interrupt();
			throw new UpstreamException("이미지를 가져오는 중 중단되었습니다.");
		} catch (IOException e) {
			log.warn("Image fetch failed: host={} error={}", uri.getHost(), e.toString());
			throw new UpstreamException("이미지를 가져오지 못했습니다.");
		}
	}
}
