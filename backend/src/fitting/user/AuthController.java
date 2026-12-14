package fitting.user;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import fitting.common.CurrentUser;

import jakarta.validation.Valid;
import fitting.user.AuthDtos.DeleteAccountRequest;
import fitting.user.AuthDtos.LoginRequest;
import fitting.user.AuthDtos.NicknameRequest;
import fitting.user.AuthDtos.PasswordChangeRequest;
import fitting.user.AuthDtos.LoginResponse;
import fitting.user.AuthDtos.SignupRequest;
import fitting.user.AuthDtos.UserResponse;
import fitting.user.FigureDtos.FigureRequest;
import fitting.user.FigureDtos.FigureResponse;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

	private final AuthService auth;
	private final AccountService account;
	private final BodyService body;
	private final CurrentUser currentUser;
	private final JwtService jwt;

	public AuthController(AuthService auth, AccountService account, BodyService body, CurrentUser currentUser,
			JwtService jwt) {
		this.auth = auth;
		this.account = account;
		this.body = body;
		this.currentUser = currentUser;
		this.jwt = jwt;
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

	@PutMapping("/me/nickname")
	public UserResponse changeNickname(@RequestBody NicknameRequest request) {
		return UserResponse.from(auth.changeNickname(currentUser.require(), request.nickname()));
	}

	@GetMapping("/me/bodies")
	public List<FigureResponse> bodies() {
		return body.list(currentUser.require());
	}

	@PostMapping("/me/bodies")
	@ResponseStatus(HttpStatus.CREATED)
	public FigureResponse addBody(@RequestBody FigureRequest request) {
		return body.create(currentUser.require(), request);
	}

	@PutMapping("/me/bodies/{id}")
	public FigureResponse saveBody(@PathVariable Long id, @RequestBody FigureRequest request) {
		return body.update(currentUser.require(), id, request);
	}

	@DeleteMapping("/me/bodies/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteBody(@PathVariable Long id) {
		body.delete(currentUser.require(), id);
	}

	/** Every earlier token stops working, so this one comes back with a new token to stay logged in. */
	@PutMapping("/password")
	public LoginResponse changePassword(@Valid @RequestBody PasswordChangeRequest request) {
		User user = account.changePassword(currentUser.require(), request);
		return new LoginResponse(jwt.issue(user), UserResponse.from(user));
	}

	@DeleteMapping("/me")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteAccount(@Valid @RequestBody DeleteAccountRequest request) {
		account.delete(currentUser.require(), request);
	}
}
