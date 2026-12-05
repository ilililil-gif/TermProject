package com.fitting.user;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record SignupRequest(
		@NotBlank(message = "아이디를 입력하세요.")
		@Pattern(regexp = "[A-Za-z0-9_]{3,20}", message = "아이디는 영문, 숫자, _ 3~20자여야 합니다.")
		String username,

		@NotBlank(message = "비밀번호를 입력하세요.")
		@Size(min = 8, max = 72, message = "비밀번호는 8~72자여야 합니다.")
		String password) {
}
