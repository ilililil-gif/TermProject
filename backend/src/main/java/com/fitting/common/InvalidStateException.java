package com.fitting.common;

import org.springframework.http.HttpStatus;

/** 409: the action is not allowed in the resource's current state. */
public class InvalidStateException extends ApiException {

	public InvalidStateException(String message) {
		super(HttpStatus.CONFLICT, "INVALID_STATE", message);
	}
}
