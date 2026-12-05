package com.fitting.user;

public record LoginResponse(String token, UserResponse user) {
}
