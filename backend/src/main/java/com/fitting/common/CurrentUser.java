package com.fitting.common;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import com.fitting.user.User;
import com.fitting.user.UserRepository;

/**
 * The logged-in user of the current request. The token only proves who the user was
 * when it was issued; the user is read from the DB on every call, so a deleted user's
 * token stops working.
 */
@Component
public class CurrentUser {

	private final UserRepository users;

	public CurrentUser(UserRepository users) {
		this.users = users;
	}

	/** For endpoints open to visitors: the logged-in user, or null for an anonymous visitor. */
	public User findOrNull() {
		try {
			return require();
		} catch (UnauthorizedException e) {
			return null;
		}
	}

	public User require() {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (!(authentication instanceof JwtAuthenticationToken jwt)) {
			throw new UnauthorizedException();
		}
		long id;
		try {
			id = Long.parseLong(jwt.getToken().getSubject());
		} catch (NumberFormatException e) {
			throw new UnauthorizedException();
		}
		return users.findById(id).orElseThrow(UnauthorizedException::new);
	}
}
