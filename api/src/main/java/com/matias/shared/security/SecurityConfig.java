// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import java.time.Clock;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimNames;
import org.springframework.security.oauth2.jwt.JwtClaimValidator;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.web.authentication.BearerTokenAuthenticationFilter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.session.DisableEncodeUrlFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@Configuration
@EnableConfigurationProperties(GuardSettings.class)
class SecurityConfig {

  static final String CONTENT_SECURITY_POLICY = "default-src 'none'; frame-ancestors 'none'";
  static final String PERMISSIONS_POLICY = "geolocation=(), camera=(), microphone=()";

  @Bean
  BurstGuard burstGuard(GuardSettings settings, BurstGuard.BlockStore store) {
    return new BurstGuard(
        new BurstGuard.Limits(
            settings.burstPerTenSeconds(),
            settings.burstPerFiveMinutes(),
            settings.failuresPerMinute()),
        store,
        Clock.systemUTC());
  }

  @Bean
  JwtAuthenticationConverter jwtAuthenticationConverter(
      @Value("${matias.security.roles-claim}") String rolesClaim) {
    JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(new JwtRolesConverter(rolesClaim));
    return converter;
  }

  /** Boot la suma a las validaciones de firma, emisor y vencimiento. */
  @Bean
  OAuth2TokenValidator<Jwt> subjectRequired() {
    return new JwtClaimValidator<String>(JwtClaimNames.SUB, sub -> sub != null && !sub.isBlank());
  }

  /**
   * Solo entran tokens de acceso pedidos por la web (ADR-006). Cognito pone el cliente en {@code
   * client_id}; otros emisores, en {@code aud}. Con un emisor real, olvidar el cliente no abre la
   * puerta: la API no arranca.
   */
  @Bean
  OAuth2TokenValidator<Jwt> clientRequired(
      @Value("${spring.security.oauth2.resourceserver.jwt.issuer-uri:}") String issuer,
      @Value("${MATIAS_CLIENT_ID:}") String clientId) {
    if (clientId.isBlank()) {
      if (issuer.startsWith("https://")) {
        throw new IllegalStateException("MATIAS_CLIENT_ID is required with a real issuer");
      }
      return token -> OAuth2TokenValidatorResult.success();
    }
    return token -> {
      List<String> audience = token.getAudience();
      boolean ours =
          clientId.equals(token.getClaimAsString("client_id"))
              || (audience != null && audience.contains(clientId));
      String use = token.getClaimAsString("token_use");
      return ours && (use == null || use.equals("access"))
          ? OAuth2TokenValidatorResult.success()
          : OAuth2TokenValidatorResult.failure(
              new OAuth2Error(OAuth2ErrorCodes.INVALID_TOKEN, "Token of another client", null));
    };
  }

  @Bean
  SecurityFilterChain api(
      HttpSecurity http,
      JwtAuthenticationConverter jwtConverter,
      BurstGuard burst,
      GuardSettings settings,
      CorsConfigurationSource cors) {
    ProblemSecurityHandlers problems = new ProblemSecurityHandlers();
    http.csrf(AbstractHttpConfigurer::disable)
        .cors(c -> c.configurationSource(cors))
        .headers(h ->
            h.contentSecurityPolicy(c -> c.policyDirectives(CONTENT_SECURITY_POLICY))
                .permissionsPolicyHeader(p -> p.policy(PERMISSIONS_POLICY)))
        .addFilterBefore(new ServerTimingFilter(), DisableEncodeUrlFilter.class)
        .addFilterBefore(new RequestGuardFilter(burst, settings), DisableEncodeUrlFilter.class)
        .addFilterAfter(new SubjectGuardFilter(burst), BearerTokenAuthenticationFilter.class)
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .authorizeHttpRequests(a ->
            a.requestMatchers("/v1/health")
                .permitAll()
                .requestMatchers("/v1/admin/**")
                .hasRole("ADMIN")
                .anyRequest()
                .authenticated())
        .oauth2ResourceServer(o ->
            o.jwt(j -> j.jwtAuthenticationConverter(jwtConverter))
                .authenticationEntryPoint(problems)
                .accessDeniedHandler(problems))
        .exceptionHandling(e -> e.authenticationEntryPoint(problems).accessDeniedHandler(problems))
        .httpBasic(AbstractHttpConfigurer::disable)
        .formLogin(AbstractHttpConfigurer::disable)
        .logout(AbstractHttpConfigurer::disable);
    return http.build();
  }

  /** CORS solo para el origen de la web; vacío = sin CORS (web y API en el mismo origen). */
  @Bean
  CorsConfigurationSource corsConfigurationSource(
      @Value("${matias.cors.allowed-origin:}") String allowedOrigin) {
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    if (!allowedOrigin.isBlank()) {
      CorsConfiguration config = new CorsConfiguration();
      config.setAllowedOrigins(List.of(allowedOrigin));
      config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
      config.setAllowedHeaders(
          List.of("Authorization", "Content-Type", "Idempotency-Key", "X-Client-Version"));
      config.setExposedHeaders(List.of("Retry-After"));
      config.setMaxAge(3600L);
      source.registerCorsConfiguration("/v1/**", config);
    }
    return source;
  }
}
