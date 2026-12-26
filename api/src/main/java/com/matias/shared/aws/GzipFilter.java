// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.zip.GZIPOutputStream;
import org.springframework.context.annotation.Profile;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

/**
 * Comprime las respuestas grandes en Lambda: ahí no hay Tomcat, así que {@code server.compression}
 * no hace nada, y la Function URL tampoco comprime. El adaptador manda en base64 lo que no es
 * texto.
 */
@Component
@Profile("lambda")
@Order(Ordered.HIGHEST_PRECEDENCE)
class GzipFilter extends OncePerRequestFilter {

  /** El mismo mínimo que {@code server.compression.min-response-size}. */
  private static final int MIN_BYTES = 1024;

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String accepted = request.getHeader(HttpHeaders.ACCEPT_ENCODING);
    if (accepted == null || !accepted.contains("gzip")) {
      chain.doFilter(request, response);
      return;
    }
    ContentCachingResponseWrapper held = new ContentCachingResponseWrapper(response);
    chain.doFilter(request, held);
    if (held.getContentSize() < MIN_BYTES) {
      held.copyBodyToResponse();
      return;
    }
    response.setHeader(HttpHeaders.CONTENT_ENCODING, "gzip");
    response.addHeader(HttpHeaders.VARY, HttpHeaders.ACCEPT_ENCODING);
    try (GZIPOutputStream out = new GZIPOutputStream(response.getOutputStream())) {
      out.write(held.getContentAsByteArray());
    }
  }
}
