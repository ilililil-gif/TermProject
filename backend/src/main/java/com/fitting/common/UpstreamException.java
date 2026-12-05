package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 502: something we depend on (an image host, an external API) failed or answered with something unusable. */
public class UpstreamException extends ApiException {

	public UpstreamException(String message) {
		super(HttpStatus.BAD_GATEWAY, "UPSTREAM_ERROR", message);
	}
}
