package fitting.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import fitting.user.User.Role;

/** What the login and signup endpoints receive and send back. */
public final class AuthDtos {

	private AuthDtos() {
	}

	public record LoginRequest(
			@NotBlank(message = "아이디를 입력하세요.") String username,
			@NotBlank(message = "비밀번호를 입력하세요.") String password) {
	}

	public record LoginResponse(String token, UserResponse user) {
	}

	public record SignupRequest(
			@NotBlank(message = "아이디를 입력하세요.")
			@Pattern(regexp = "[A-Za-z0-9_]{3,20}", message = "아이디는 영문, 숫자, _ 3~20자여야 합니다.")
			String username,

			// Trimmed and checked in AuthService.
			@NotBlank(message = "닉네임을 입력하세요.")
			String nickname,

			@NotBlank(message = "비밀번호를 입력하세요.")
			@Size(min = 8, max = 72, message = "비밀번호는 8~72자여야 합니다.")
			String password) {
	}

	public record PasswordChangeRequest(
			@NotBlank(message = "현재 비밀번호를 입력하세요.") String currentPassword,

			@NotBlank(message = "새 비밀번호를 입력하세요.")
			@Size(min = 8, max = 72, message = "비밀번호는 8~72자여야 합니다.")
			String newPassword) {
	}

	public record NicknameRequest(String nickname) {
	}

	public record DeleteAccountRequest(@NotBlank(message = "비밀번호를 입력하세요.") String password) {
	}

	public record UserResponse(Long id, String username, String nickname, Role role) {

		public static UserResponse from(User user) {
			return new UserResponse(user.getId(), user.getUsername(), user.getNickname(), user.getRole());
		}
	}
}
