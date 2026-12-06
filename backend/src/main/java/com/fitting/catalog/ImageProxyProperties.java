package com.fitting.catalog;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.image-proxy.allowed-host-suffixes: only these hosts (and their subdomains) may be fetched through us. */
@ConfigurationProperties(prefix = "app.image-proxy")
public record ImageProxyProperties(List<String> allowedHostSuffixes) {

	public List<String> suffixesOrDefault() {
		return allowedHostSuffixes == null || allowedHostSuffixes.isEmpty() ? List.of("pstatic.net", "msscdn.net")
				: allowedHostSuffixes;
	}
}
