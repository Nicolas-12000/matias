// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import com.matias.shared.error.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Expulsión por ráfaga de quien ya tiene token válido: se cuenta por usuario y no por IP, porque
 * varias personas comparten la wifi del gimnasio. Va después de validar el JWT.
 */
final class SubjectGuardFilter extends OncePerRequestFilter {

  private final BurstGuard burst;

  SubjectGuardFilter(BurstGuard burst) {
    this.burst = burst;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    Authentication auth = SecurityContextHolder.getContext().getAuthentication();
    if (auth != null
        && auth.isAuthenticated()
        && request.getHeader(HttpHeaders.AUTHORIZATION) != null) {
      String key = "sub:" + RequestGuardFilter.hash(auth.getName());
      Optional<Duration> blocked = burst.blockedFor(key);
      if (blocked.isEmpty()) {
        blocked = burst.recordRequest(key);
      }
      if (blocked.isPresent()) {
        response.setHeader(
            HttpHeaders.RETRY_AFTER, String.valueOf(Math.max(1, blocked.get().toSeconds())));
        ProblemResponses.write(
            response, ErrorCode.TEMPORARILY_BLOCKED, "subject temporarily blocked");
        return;
      }
    }
    chain.doFilter(request, response);
  }
}
