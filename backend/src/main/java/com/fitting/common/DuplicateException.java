package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 409: the same thing already exists (duplicate username, duplicate like, ...). */
public class DuplicateException extends ApiException {

	public DuplicateException(String message) {
		super(HttpStatus.CONFLICT, "DUPLICATE", message);
	}
}
