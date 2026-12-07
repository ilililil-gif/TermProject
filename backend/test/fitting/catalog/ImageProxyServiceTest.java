package fitting.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.InetAddress;
import java.net.URI;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import fitting.common.ApiException.UpstreamException;
import fitting.common.ApiException.ValidationException;

class ImageProxyServiceTest {

	/** Records what would be fetched and answers with a canned response; no network involved. */
	static class FakeFetcher implements ImageFetcher {
		final List<URI> fetched = new ArrayList<>();
		ImageFetcher.Response response = new ImageFetcher.Response(200, "image/png", new byte[] {1, 2, 3});

		@Override
		public Response fetch(URI uri, int maxBytes) {
			fetched.add(uri);
			return response;
		}
	}

	FakeFetcher fetcher;
	ImageProxyService service;

	@BeforeEach
	void setUp() {
		fetcher = new FakeFetcher();
		// "localhost" is allow-listed on purpose so that the IP check, not the host list, is what rejects it.
		// DNS is faked: localhost really is loopback, every other name "resolves" to a public address.
		HostResolver resolver = host -> host.equals("localhost")
				? InetAddress.getAllByName("localhost")
				: new InetAddress[] { InetAddress.getByAddress(new byte[] { (byte) 93, (byte) 184, (byte) 216, 34 }) };
		service = new ImageProxyService(fetcher, List.of("pstatic.net", "localhost"), resolver);
	}

	@Test
	void fetch_nonStandardJpgContentType_isTreatedAsJpeg() {
		fetcher.response = new ImageFetcher.Response(200, "image/jpg", new byte[] { 1, 2, 3 });

		ProxiedImage image = service.fetch("https://shopping-phinf.pstatic.net/a.jpg");

		assertThat(image.contentType()).isEqualTo("image/jpeg");
	}

	@Test
	void fetch_allowedHttpsImage_returnsBytesAndContentType() {
		ProxiedImage image = service.fetch("https://shopping-phinf.pstatic.net/a.png");

		assertThat(image.bytes()).containsExactly(1, 2, 3);
		assertThat(image.contentType()).isEqualTo("image/png");
		assertThat(fetcher.fetched).hasSize(1);
	}

	@Test
	void rejects_http_andOtherSchemes() {
		for (String url : new String[] {"http://shopping-phinf.pstatic.net/a.png", "ftp://a.pstatic.net/a.png",
				"file:///etc/passwd", "javascript:alert(1)", "not a url", "", null}) {
			assertThatThrownBy(() -> service.fetch(url)).as(String.valueOf(url)).isInstanceOf(ValidationException.class);
		}
		assertThat(fetcher.fetched).isEmpty();
	}

	@Test
	void rejects_hostNotInAllowList() {
		for (String url : new String[] {"https://evil.example.com/a.png", "https://pstatic.net.evil.com/a.png",
				"https://notpstatic.net/a.png", "https://127.0.0.1/a.png", "https://10.0.0.1/a.png",
				"https://169.254.169.254/latest/meta-data", "https://[::1]/a.png"}) {
			assertThatThrownBy(() -> service.fetch(url)).as(url).isInstanceOf(ValidationException.class);
		}
		assertThat(fetcher.fetched).isEmpty();
	}

	@Test
	void rejects_allowedHostThatResolvesToLoopback() {
		assertThatThrownBy(() -> service.fetch("https://localhost/a.png")).isInstanceOf(ValidationException.class);
		assertThat(fetcher.fetched).isEmpty();
	}

	@Test
	void rejects_urlWithCredentials() {
		assertThatThrownBy(() -> service.fetch("https://user:pw@shopping-phinf.pstatic.net/a.png"))
				.isInstanceOf(ValidationException.class);
	}

	@Test
	void rejects_nonImageContentType() {
		fetcher.response = new ImageFetcher.Response(200, "text/html", "<html>".getBytes());
		assertThatThrownBy(() -> service.fetch("https://a.pstatic.net/a.png")).isInstanceOf(UpstreamException.class);
	}

	@Test
	void rejects_svgImages() {
		// an SVG can carry scripts, so only raster formats are served from our origin
		fetcher.response = new ImageFetcher.Response(200, "image/svg+xml", "<svg/>".getBytes());
		assertThatThrownBy(() -> service.fetch("https://a.pstatic.net/a.svg")).isInstanceOf(UpstreamException.class);
	}

	@Test
	void rejects_over5MB() {
		fetcher.response = new ImageFetcher.Response(200, "image/png", new byte[5 * 1024 * 1024 + 1]);
		assertThatThrownBy(() -> service.fetch("https://a.pstatic.net/a.png")).isInstanceOf(UpstreamException.class);
	}

	@Test
	void redirectsAndErrorsAreNotFollowedOrServed() {
		for (int status : new int[] {301, 302, 404, 500}) {
			fetcher.response = new ImageFetcher.Response(status, "image/png", new byte[] {1});
			assertThatThrownBy(() -> service.fetch("https://a.pstatic.net/a.png"))
					.as("status " + status).isInstanceOf(UpstreamException.class);
		}
	}
}
