package fitting.catalog;

import java.net.InetAddress;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.UnknownHostException;
import java.util.List;
import java.util.Locale;
import java.util.Set;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import fitting.common.ApiException.UpstreamException;
import fitting.common.ApiException.ValidationException;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Fetches a product picture for the AI features, which hand its bytes to the image model. This is a server-side
 * request to a user-supplied address, so it is locked down: https only, no credentials or odd ports, host must be on the allow list, the host must not resolve to
 * an internal address, no redirects, only raster images, at most 5 MB.
 */
@Service
public class ImageProxyService {

	static final int MAX_BYTES = 5 * 1024 * 1024;
	// SVG is deliberately absent: the image model takes raster pictures only, and SVG can carry scripts.
	private static final Set<String> ALLOWED_TYPES = Set.of("image/png", "image/jpeg", "image/gif", "image/webp");

	private final ImageFetcher fetcher;
	private final List<String> allowedHostSuffixes;
	private final HostResolver resolver;

	@Autowired
	public ImageProxyService(ImageFetcher fetcher, ImageProxyProperties properties) {
		this(fetcher, properties.suffixesOrDefault(), HostResolver.SYSTEM);
	}

	public ImageProxyService(ImageFetcher fetcher, List<String> allowedHostSuffixes, HostResolver resolver) {
		this.fetcher = fetcher;
		this.allowedHostSuffixes = allowedHostSuffixes.stream().map(s -> s.toLowerCase(Locale.ROOT)).toList();
		this.resolver = resolver;
	}

	public ProxiedImage fetch(String url) {
		URI uri = parse(url);
		String host = uri.getHost().toLowerCase(Locale.ROOT);
		if (!isAllowedHost(host)) {
			throw new ValidationException("무신사·네이버 쇼핑의 사진 주소만 사용할 수 있습니다. 상품 페이지 주소가 아니라 '이미지 주소 복사'로 넣어 주세요.");
		}
		assertPublicAddress(host);

		ImageFetcher.Response response = fetcher.fetch(uri, MAX_BYTES);
		if (response.status() != 200) {
			throw new UpstreamException("이미지를 가져오지 못했습니다. (상태 코드 " + response.status() + ")");
		}
		if (response.body() == null || response.body().length > MAX_BYTES) {
			throw new UpstreamException("이미지가 너무 큽니다.");
		}
		String type = response.contentType() == null ? ""
				: response.contentType().split(";")[0].strip().toLowerCase(Locale.ROOT);
		if (type.equals("image/jpg")) { // some CDNs (Musinsa) use this non-standard name for JPEG
			type = "image/jpeg";
		}
		if (!ALLOWED_TYPES.contains(type)) {
			throw new UpstreamException("지원하지 않는 이미지 형식입니다.");
		}
		return new ProxiedImage(response.body(), type);
	}

	private static URI parse(String url) {
		if (url == null || url.isBlank()) {
			throw new ValidationException("이미지 주소가 필요합니다.");
		}
		URI uri;
		try {
			uri = new URI(url.strip());
		} catch (URISyntaxException e) {
			throw new ValidationException("이미지 주소가 올바르지 않습니다.");
		}
		boolean ok = "https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null
				&& uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
		if (!ok) {
			throw new ValidationException("https 이미지 주소만 사용할 수 있습니다.");
		}
		return uri;
	}

	private boolean isAllowedHost(String host) {
		return isAllowedHost(allowedHostSuffixes, host);
	}

	/** Also used to check the picture address of an outfit item, so the screen and the proxy accept the same hosts. */
	public static boolean isAllowedHost(List<String> suffixes, String host) {
		String name = host.toLowerCase(Locale.ROOT);
		return suffixes.stream().map(s -> s.toLowerCase(Locale.ROOT)).anyMatch(s -> name.equals(s) || name.endsWith("." + s));
	}

	/** Second line of defence: an allowed name that points at an internal address is still refused. */
	private void assertPublicAddress(String host) {
		InetAddress[] addresses;
		try {
			addresses = resolver.resolve(host);
		} catch (UnknownHostException e) {
			throw new UpstreamException("이미지 서버를 찾을 수 없습니다.");
		}
		for (InetAddress address : addresses) {
			if (isInternal(address)) {
				throw new ValidationException("허용되지 않은 이미지 주소입니다.");
			}
		}
	}

	private static boolean isInternal(InetAddress a) {
		byte[] raw = a.getAddress();
		boolean ipv6UniqueLocal = raw.length == 16 && (raw[0] & 0xFE) == 0xFC;
		return a.isAnyLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress() || a.isSiteLocalAddress()
				|| a.isMulticastAddress() || ipv6UniqueLocal;
	}

	/** app.image-proxy.allowed-host-suffixes: only these hosts (and their subdomains) may be fetched through us. */
	@ConfigurationProperties(prefix = "app.image-proxy")
	public record ImageProxyProperties(List<String> allowedHostSuffixes) {

		public List<String> suffixesOrDefault() {
			return allowedHostSuffixes == null || allowedHostSuffixes.isEmpty() ? List.of("pstatic.net", "msscdn.net")
					: allowedHostSuffixes;
		}
	}
}
