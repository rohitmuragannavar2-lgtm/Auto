
package com.autosphere.config;

import com.autosphere.security.JwtService;
import io.jsonwebtoken.Claims;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;

import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;

@Configuration
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain filterChain(
            HttpSecurity http,
            JwtService jwt,
            @Value("${app.cors.allowed-origin}") String origin
    ) throws Exception {

        OncePerRequestFilter jwtFilter = new OncePerRequestFilter() {

            @Override
            protected void doFilterInternal(
                    HttpServletRequest request,
                    HttpServletResponse response,
                    FilterChain chain
            ) throws ServletException, IOException {

                String authorization =
                        request.getHeader(HttpHeaders.AUTHORIZATION);

                if (authorization != null
                        && authorization.startsWith("Bearer ")) {

                    String token = authorization.substring(7);

                    try {
                        Claims claims = jwt.parse(token);

                        String email = claims.getSubject();
                        String role = claims.get("role", String.class);

                        if (email != null && !email.isBlank()
                                && role != null && !role.isBlank()) {

                            var authentication =
                                    new UsernamePasswordAuthenticationToken(
                                            email,
                                            null,
                                            List.of(
                                                    new SimpleGrantedAuthority(
                                                            "ROLE_" + role.toUpperCase()
                                                    )
                                            )
                                    );

                            SecurityContextHolder.getContext()
                                    .setAuthentication(authentication);
                        }

                    } catch (Exception exception) {
                        SecurityContextHolder.clearContext();
                    }
                }

                chain.doFilter(request, response);
            }
        };

        http
            .csrf(csrf -> csrf.disable())

            .cors(cors -> cors.configurationSource(request -> {
                CorsConfiguration config = new CorsConfiguration();

                config.setAllowedOrigins(Arrays.stream(origin.split(","))
                        .map(String::trim)
                        .filter(value -> !value.isEmpty())
                        .toList());

                config.setAllowedMethods(List.of(
                        "GET",
                        "POST",
                        "PUT",
                        "PATCH",
                        "DELETE",
                        "OPTIONS"
                ));

                config.setAllowedHeaders(List.of("*"));
                config.setAllowCredentials(true);

                return config;
            }))

            .sessionManagement(session ->
                    session.sessionCreationPolicy(
                            SessionCreationPolicy.STATELESS
                    )
            )

            .authorizeHttpRequests(auth -> auth

                    .requestMatchers(HttpMethod.OPTIONS, "/**")
                    .permitAll()

                    .requestMatchers(
                            "/api/auth/**",
                            "/api/health",
                            "/api/models/**"
                    ).permitAll()

                    .requestMatchers(
                            HttpMethod.POST,
                            "/api/test-drives"
                    ).permitAll()

                    // ADMIN APIs
                    .requestMatchers("/api/admin/**")
                    .hasRole("ADMIN")

                    // SERVICE APIs
                    .requestMatchers("/api/service/**")
                    .hasRole("SERVICE")

                    // SERVICE REQUEST STATUS API
                    .requestMatchers(
                            "/api/service-requests/service/**"
                    ).hasRole("SERVICE")

                    // SERVICE RECORD APIs
                    .requestMatchers(
                            "/api/service-records/service/**",
                            "/api/service-records/service"
                    ).hasRole("SERVICE")

                    // Notifications accessible by Owner, Admin, and Service Staff
                    .requestMatchers("/api/notifications/**")
                    .hasAnyRole("OWNER", "ADMIN", "SERVICE")

                    // Owner-only billing and Razorpay payment APIs
                    .requestMatchers(
                            "/api/invoices/**",
                            "/api/payments/**"
                    ).hasRole("OWNER")

                    // Remaining authenticated APIs
                    .anyRequest().authenticated()
            )

            .addFilterBefore(
                    jwtFilter,
                    UsernamePasswordAuthenticationFilter.class
            );

        return http.build();
    }
}
