package fitting.common;

import java.util.Optional;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import fitting.user.User;
import fitting.user.UserRepository;
import fitting.common.ApiException.UnauthorizedException;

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
		return find().orElse(null);
	}

	public User require() {
		return find().orElseThrow(UnauthorizedException::new);
	}

	private Optional<User> find() {
		Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
		if (!(authentication instanceof JwtAuthenticationToken jwt)) {
			return Optional.empty();
		}
		try {
			// A token from before the last password change no longer logs anyone in.
			Number version = jwt.getToken().getClaim("pv");
			int issuedWith = version == null ? 0 : version.intValue();
			return users.findById(Long.parseLong(jwt.getToken().getSubject()))
					.filter(user -> user.getPasswordVersion() == issuedWith);
		} catch (NumberFormatException e) {
			return Optional.empty();
		}
	}
}
