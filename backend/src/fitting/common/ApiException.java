package fitting.common;

import org.springframework.http.HttpStatus;

/** An error the client caused or must be told about. Mapped to {code, message} JSON. */
public abstract class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final String code;

	protected ApiException(HttpStatus status, String code, String message) {
		super(message);
		this.status = status;
		this.code = code;
	}

	public HttpStatus getStatus() {
		return status;
	}

	public String getCode() {
		return code;
	}

	/** 409: the same thing already exists (duplicate username, duplicate like, ...). */
	public static class DuplicateException extends ApiException {

		public DuplicateException(String message) {
			super(HttpStatus.CONFLICT, "DUPLICATE", message);
		}
	}

	/** 403: logged in, but not allowed to do this. */
	public static class ForbiddenException extends ApiException {

		public ForbiddenException(String message) {
			super(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
		}
	}

	/** 409: the action is not allowed in the resource's current state. */
	public static class InvalidStateException extends ApiException {

		public InvalidStateException(String message) {
			super(HttpStatus.CONFLICT, "INVALID_STATE", message);
		}
	}

	/** 404: does not exist, or the caller is not allowed to know it exists. */
	public static class NotFoundException extends ApiException {

		public NotFoundException(String message) {
			super(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
		}
	}

	/** 429: the user has used up a usage limit (for example the daily number of AI previews). */
	public static class QuotaExceededException extends ApiException {

		public QuotaExceededException(String message) {
			super(HttpStatus.TOO_MANY_REQUESTS, "QUOTA_EXCEEDED", message);
		}
	}

	/** 401: not logged in, or the login failed. */
	public static class UnauthorizedException extends ApiException {

		public UnauthorizedException() {
			this("로그인이 필요합니다.");
		}

		public UnauthorizedException(String message) {
			super(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", message);
		}
	}

	/** 503: an optional feature is switched off on this server (for example no API key is configured). */
	public static class UnavailableException extends ApiException {

		public UnavailableException(String message) {
			super(HttpStatus.SERVICE_UNAVAILABLE, "UNAVAILABLE", message);
		}
	}

	/** 502: something we depend on (an image host, an external API) failed or answered with something unusable. */
	public static class UpstreamException extends ApiException {

		public UpstreamException(String message) {
			super(HttpStatus.BAD_GATEWAY, "UPSTREAM_ERROR", message);
		}
	}

	/** 400: the input is malformed or out of range. */
	public static class ValidationException extends ApiException {

		public ValidationException(String message) {
			super(HttpStatus.BAD_REQUEST, "VALIDATION", message);
		}
	}
}
