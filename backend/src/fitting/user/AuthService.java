package fitting.user;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import fitting.common.ApiException.DuplicateException;
import fitting.common.ApiException.UnauthorizedException;
import fitting.common.ApiException.ValidationException;
import fitting.user.AuthDtos.LoginRequest;
import fitting.user.AuthDtos.LoginResponse;
import fitting.user.AuthDtos.SignupRequest;
import fitting.user.AuthDtos.UserResponse;
import fitting.user.User.Role;

@Service
public class AuthService {

	private static final String DUPLICATE_MESSAGE = "이미 사용 중인 아이디입니다.";

	private final UserRepository users;
	private final PasswordEncoder encoder;
	private final JwtService jwt;

	public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt) {
		this.users = users;
		this.encoder = encoder;
		this.jwt = jwt;
	}

	/** Usernames are stored lowercase, so "User1" and "user1" are the same account. New accounts are always USER. */
	@Transactional
	public User signup(SignupRequest request) {
		if (tooLongForBcrypt(request.password())) {
			throw new ValidationException("password: 비밀번호가 너무 깁니다(영문 기준 72자, 한글은 24자 이내).");
		}
		String username = request.username().toLowerCase(Locale.ROOT);
		if (users.existsByUsername(username)) {
			throw new DuplicateException(DUPLICATE_MESSAGE);
		}
		try {
			return users.saveAndFlush(new User(username, encoder.encode(request.password()), Role.USER));
		} catch (DataIntegrityViolationException e) {
			// A concurrent signup won the race; the unique constraint is the final judge.
			throw new DuplicateException(DUPLICATE_MESSAGE);
		}
	}

	@Transactional(readOnly = true)
	public LoginResponse login(LoginRequest request) {
		if (tooLongForBcrypt(request.password())) {
			throw new UnauthorizedException("아이디 또는 비밀번호가 올바르지 않습니다.");
		}
		User user = users.findByUsername(request.username().toLowerCase(Locale.ROOT))
				.filter(found -> encoder.matches(request.password(), found.getPasswordHash()))
				.orElseThrow(() -> new UnauthorizedException("아이디 또는 비밀번호가 올바르지 않습니다."));
		return new LoginResponse(jwt.issue(user), UserResponse.from(user));
	}

	/** BCrypt rejects more than 72 bytes (Hangul takes 3 bytes per character), which would otherwise surface as a 500. */
	private static boolean tooLongForBcrypt(String password) {
		return password.getBytes(StandardCharsets.UTF_8).length > 72;
	}
}
