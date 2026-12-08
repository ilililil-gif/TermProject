package fitting.user;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gives accounts made before nicknames existed their username (without "_", cut to 10 characters) as nickname, with a number at the
 * end if someone has that already. Safe to run repeatedly.
 */
@Component
public class NicknameMigration implements ApplicationRunner {

	private final UserRepository users;

	public NicknameMigration(UserRepository users) {
		this.users = users;
	}

	@Override
	@Transactional
	public void run(ApplicationArguments args) {
		for (User user : users.findAll()) {
			// "_" was allowed for a while; such nicknames are redone like missing ones.
			if (user.getNickname() == null || user.getNickname().contains("_")) {
				user.setNickname(free(user.getUsername()));
				users.saveAndFlush(user);
			}
		}
	}

	private String free(String username) {
		// A username may hold "_", a nickname may not.
		String base = username.replace("_", "");
		if (base.length() < 2) {
			base = "user";
		}
		String candidate = cut(base, User.NICKNAME_MAX);
		for (int n = 2; users.existsByNicknameIgnoreCase(candidate); n++) {
			String number = String.valueOf(n);
			candidate = cut(base, User.NICKNAME_MAX - number.length()) + number;
		}
		return candidate;
	}

	private static String cut(String value, int max) {
		return value.substring(0, Math.min(value.length(), max));
	}
}
