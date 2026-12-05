package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 429: the user has used up a usage limit (for example the daily number of AI previews). */
public class QuotaExceededException extends ApiException {

	public QuotaExceededException(String message) {
		super(HttpStatus.TOO_MANY_REQUESTS, "QUOTA_EXCEEDED", message);
	}
}
