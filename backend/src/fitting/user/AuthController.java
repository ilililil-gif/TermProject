package fitting.user;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;

import jakarta.validation.Valid;
import fitting.user.AuthDtos.LoginRequest;
import fitting.user.AuthDtos.LoginResponse;
import fitting.user.AuthDtos.SignupRequest;
import fitting.user.AuthDtos.UserResponse;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final AuthService auth;
	private final CurrentUser currentUser;

	public AuthController(AuthService auth, CurrentUser currentUser) {
		this.auth = auth;
		this.currentUser = currentUser;
	}

	@PostMapping("/signup")
	@ResponseStatus(HttpStatus.CREATED)
	public UserResponse signup(@Valid @RequestBody SignupRequest request) {
		return UserResponse.from(auth.signup(request));
	}

	@PostMapping("/login")
	public LoginResponse login(@Valid @RequestBody LoginRequest request) {
		return auth.login(request);
	}

	@GetMapping("/me")
	public UserResponse me() {
		return UserResponse.from(currentUser.require());
	}
}
