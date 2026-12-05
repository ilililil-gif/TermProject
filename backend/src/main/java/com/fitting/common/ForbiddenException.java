package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 403: logged in, but not allowed to do this. */
public class ForbiddenException extends ApiException {

	public ForbiddenException(String message) {
		super(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
	}
}
