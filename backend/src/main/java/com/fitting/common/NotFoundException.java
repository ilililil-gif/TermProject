package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 404: does not exist, or the caller is not allowed to know it exists. */
public class NotFoundException extends ApiException {

	public NotFoundException(String message) {
		super(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
	}
}
