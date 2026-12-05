package com.fitting.config;

import java.time.Clock;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ClockConfig {

	/** One injectable clock for the whole app ("today" for daily limits is the server's local day). */
	@Bean
	Clock clock() {
		return Clock.systemDefaultZone();
	}
}
