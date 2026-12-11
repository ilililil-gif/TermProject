package fitting.user;

import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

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

	private static final String DUPLICATE_NICKNAME_MESSAGE = "이미 사용 중인 닉네임입니다.";
	// Letters and digits only: no special characters, spaces, emoji or invisible characters, so two nicknames that look the same are the same.
	private static final Pattern NICKNAME = Pattern.compile("[가-힣ㄱ-ㅎㅏ-ㅣA-Za-z0-9]{2,10}");

	private final UserRepository users;
	private final PasswordEncoder encoder;
	private final JwtService jwt;
	private final LoginThrottle throttle;

	public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt, LoginThrottle throttle) {
		this.users = users;
		this.encoder = encoder;
		this.jwt = jwt;
		this.throttle = throttle;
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
		String nickname = checkedNickname(request.nickname());
		if (users.existsByNicknameIgnoreCase(nickname)) {
			throw new DuplicateException(DUPLICATE_NICKNAME_MESSAGE);
		}
		try {
			return users.saveAndFlush(new User(username, nickname, encoder.encode(request.password()), Role.USER));
		} catch (DataIntegrityViolationException e) {
			// A concurrent signup won the race; the unique constraints are the final judge.
			throw new DuplicateException("이미 사용 중인 아이디 또는 닉네임입니다.");
		}
	}

	/** Anyone's other nickname is refused; changing only the case of one's own is fine. */
	@Transactional
	public User changeNickname(User actor, String wanted) {
		User user = users.findById(actor.getId()).orElseThrow(UnauthorizedException::new);
		String nickname = checkedNickname(wanted);
		if (!nickname.equalsIgnoreCase(user.getNickname()) && users.existsByNicknameIgnoreCase(nickname)) {
			throw new DuplicateException(DUPLICATE_NICKNAME_MESSAGE);
		}
		user.setNickname(nickname);
		try {
			return users.saveAndFlush(user);
		} catch (DataIntegrityViolationException e) {
			throw new DuplicateException(DUPLICATE_NICKNAME_MESSAGE);
		}
	}

	private static String checkedNickname(String wanted) {
		String nickname = wanted == null ? "" : Normalizer.normalize(wanted.strip(), Normalizer.Form.NFC);
		if (!NICKNAME.matcher(nickname).matches()) {
			throw new ValidationException("닉네임은 한글, 영문, 숫자 2~10자여야 합니다.");
		}
		return nickname;
	}

	@Transactional(readOnly = true)
	public LoginResponse login(LoginRequest request) {
		if (tooLongForBcrypt(request.password())) {
			throw new UnauthorizedException("아이디 또는 비밀번호가 올바르지 않습니다.");
		}
		String username = request.username().toLowerCase(Locale.ROOT);
		throttle.check(username);
		User user = users.findByUsername(username)
				.filter(found -> encoder.matches(request.password(), found.getPasswordHash()))
				.orElseThrow(() -> {
					throttle.failed(username);
					return new UnauthorizedException("아이디 또는 비밀번호가 올바르지 않습니다.");
				});
		throttle.succeeded(username);
		return new LoginResponse(jwt.issue(user), UserResponse.from(user));
	}

	/** BCrypt rejects more than 72 bytes (Hangul takes 3 bytes per character), which would otherwise surface as a 500. */
	static boolean tooLongForBcrypt(String password) {
		return password.getBytes(StandardCharsets.UTF_8).length > 72;
	}
}
