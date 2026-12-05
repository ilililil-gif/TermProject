package com.fitting.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * app.seed.*: example data created at startup. Passwords come from the environment, never from the repository;
 * without them no accounts are created.
 */
@ConfigurationProperties(prefix = "app.seed")
public record SeedProperties(boolean enabled, String userPassword, String adminPassword) {
}
