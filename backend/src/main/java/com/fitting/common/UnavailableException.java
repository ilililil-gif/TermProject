package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 503: an optional feature is switched off on this server (for example no API key is configured). */
public class UnavailableException extends ApiException {

	public UnavailableException(String message) {
		super(HttpStatus.SERVICE_UNAVAILABLE, "UNAVAILABLE", message);
	}
}
