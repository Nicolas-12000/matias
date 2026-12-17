// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.ErrorId;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;

/** Respuestas de problema (RFC 9457) escritas a mano por los filtros, antes de llegar a MVC. */
final class ProblemResponses {

  private static final Logger log = LoggerFactory.getLogger(ProblemResponses.class);

  private ProblemResponses() {}

  static void write(HttpServletResponse response, ErrorCode code, String logMessage)
      throws IOException {
    write(response, code, code.status().value(), logMessage);
  }

  static void write(HttpServletResponse response, ErrorCode code, int status, String logMessage)
      throws IOException {
    String errorId = ErrorId.next();
    log.warn("code={} errorId={} message={}", code, errorId, logMessage);
    response.setStatus(status);
    response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
    response.setCharacterEncoding("UTF-8");
    // Todos los valores son constantes o generados aquí: no hay texto del usuario que escapar.
    response
        .getWriter()
        .write(
            "{\"type\":\"%s\",\"title\":\"%s\",\"status\":%d,\"code\":\"%s\",\"errorId\":\"%s\"}"
                .formatted(code.type(), code.title(), status, code.name(), errorId));
  }
}
