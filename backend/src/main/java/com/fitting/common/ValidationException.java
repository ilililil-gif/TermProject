package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 400: the input is malformed or out of range. */
public class ValidationException extends ApiException {

	public ValidationException(String message) {
		super(HttpStatus.BAD_REQUEST, "VALIDATION", message);
	}
}
