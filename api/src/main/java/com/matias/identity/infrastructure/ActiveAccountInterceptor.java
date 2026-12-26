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
 * Filtro 2 de la cadena (AGENTS.md §10.3): una cuenta desactivada por el admin no usa ni un token
 * vigente. Corre antes del consentimiento y de cualquier consulta de datos; solo la salud queda
 * fuera.
 */
@Configuration
class ActiveAccountInterceptor implements WebMvcConfigurer, HandlerInterceptor {

  private final IdentityUsers users;

  ActiveAccountInterceptor(IdentityUsers users) {
    this.users = users;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry
        .addInterceptor(this)
        .addPathPatterns("/v1/**")
        .excludePathPatterns("/v1/health")
        .order(0);
  }

  @Override
  public boolean preHandle(
      HttpServletRequest request, HttpServletResponse response, Object handler) {
    Principal principal = request.getUserPrincipal();
    if (principal != null) {
      users.requireActive(principal.getName());
    }
    return true;
  }
}
