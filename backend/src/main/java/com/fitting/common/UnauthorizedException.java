package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 401: not logged in, or the login failed. */
public class UnauthorizedException extends ApiException {

	public UnauthorizedException() {
		this("로그인이 필요합니다.");
	}

	public UnauthorizedException(String message) {
		super(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", message);
	}
}
