// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.ErrorId;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;

/** 401 y 403 con el mismo formato de problema que el resto de la API (AGENTS.md §8). */
final class ProblemSecurityHandlers implements AuthenticationEntryPoint, AccessDeniedHandler {

  private static final Logger log = LoggerFactory.getLogger(ProblemSecurityHandlers.class);

  @Override
  public void commence(
      HttpServletRequest request, HttpServletResponse response, AuthenticationException ex)
      throws IOException {
    response.setHeader("WWW-Authenticate", "Bearer");
    write(response, ErrorCode.AUTH_TOKEN_EXPIRED, ex.getMessage());
  }

  @Override
  public void handle(
      HttpServletRequest request, HttpServletResponse response, AccessDeniedException ex)
      throws IOException {
    write(response, ErrorCode.AUTH_FORBIDDEN, ex.getMessage());
  }

  private static void write(HttpServletResponse response, ErrorCode code, String logMessage)
      throws IOException {
    String errorId = ErrorId.next();
    log.warn("code={} errorId={} message={}", code, errorId, logMessage);
    response.setStatus(code.status().value());
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setCharacterEncoding("UTF-8");
    // Todos los valores son constantes o generados aquí: no hay texto del usuario que escapar.
    response
        .getWriter()
        .write(
            "{\"type\":\"%s\",\"title\":\"%s\",\"status\":%d,\"code\":\"%s\",\"errorId\":\"%s\"}"
                .formatted(code.type(), code.title(), code.status().value(), code.name(), errorId));
  }
}
