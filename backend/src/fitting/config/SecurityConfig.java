package fitting.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Stateless JWT authentication. Every /api/** request needs "Authorization: Bearer <token>"
 * except health, signup and login. Authorization (owner, admin) is decided in the services,
 * never only in the UI.
 *
 * CSRF protection is off on purpose: the token travels in a header, not in a cookie, so a
 * foreign page cannot make the browser attach it.
 */
@Configuration
public class SecurityConfig {

	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, JsonAuthenticationEntryPoint entryPoint,
			BearerTokenResolver bearerTokenResolver) throws Exception {
		http.csrf(AbstractHttpConfigurer::disable)
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(e -> e.authenticationEntryPoint(entryPoint))
				.oauth2ResourceServer(o -> o
						.bearerTokenResolver(bearerTokenResolver)
						.authenticationEntryPoint(entryPoint)
						.jwt(Customizer.withDefaults()))
				.authorizeHttpRequests(auth -> auth
						.requestMatchers("/api/health", "/api/auth/signup", "/api/auth/login").permitAll()
						// Visitors may browse published outfits; the service hides everything else (404).
						.requestMatchers(HttpMethod.GET, "/api/outfits/public").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/outfits/mine").authenticated()
						.requestMatchers(HttpMethod.GET, "/api/outfits/{id:\\d+}").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/cutouts/{ref:[0-9a-f-]+}").permitAll()
						.requestMatchers("/api/**").authenticated()
						.anyRequest().permitAll());
		return http.build();
	}

	/**
	 * A stale or garbage token left in the browser must not stop someone from logging in again,
	 * so these endpoints never look at the Authorization header.
	 */
	@Bean
	BearerTokenResolver bearerTokenResolver() {
		DefaultBearerTokenResolver delegate = new DefaultBearerTokenResolver();
		return request -> {
			String path = request.getRequestURI();
			if ("/api/auth/login".equals(path) || "/api/auth/signup".equals(path)) {
				return null;
			}
			return delegate.resolve(request);
		};
	}
}
