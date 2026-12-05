package com.fitting.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** app.jwt.secret: HS256 signing key (at least 32 bytes). app.jwt.expires-minutes: token lifetime. */
@ConfigurationProperties(prefix = "app.jwt")
public record JwtProperties(String secret, long expiresMinutes) {
}
