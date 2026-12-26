// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.application.IdentityUsers;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.security.Principal;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * REQ-CONSENT-3: las rutas de datos exigen la política aceptada. Quedan fuera la salud, el perfil y
 * todo {@code /v1/me/**} (aceptar, exportar y borrar la cuenta no dependen del consentimiento).
 */
@Configuration
class ConsentInterceptor implements WebMvcConfigurer, HandlerInterceptor {

  private final IdentityUsers users;

  ConsentInterceptor(IdentityUsers users) {
    this.users = users;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry
        .addInterceptor(this)
        .addPathPatterns("/v1/**")
        .excludePathPatterns("/v1/health", "/v1/me", "/v1/me/**")
        .order(1);
  }

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    Principal principal = request.getUserPrincipal();
    if (principal != null) {
      users.requireConsent(principal.getName());
    }
    return true;
  }
}
