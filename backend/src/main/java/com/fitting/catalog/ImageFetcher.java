package com.fitting.catalog;

import java.net.URI;

/** Downloads one URL. Must never follow redirects. Returns at most maxBytes + 1 bytes so callers can detect "too big". */
public interface ImageFetcher {

	record Response(int status, String contentType, byte[] body) {
	}

	Response fetch(URI uri, int maxBytes);
}
