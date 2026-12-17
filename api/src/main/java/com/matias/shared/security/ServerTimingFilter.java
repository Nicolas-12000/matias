// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Locale;
import org.springframework.security.web.util.OnCommittedResponseWrapper;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Primer filtro de la cadena: pone {@code Server-Timing: total;dur=<ms>} en toda respuesta, también
 * en las que rechazan los demás filtros (AGENTS.md §4, latencia). El encabezado se escribe justo
 * antes de que la respuesta se confirme, porque después ya no se puede cambiar.
 */
final class ServerTimingFilter extends OncePerRequestFilter {

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    long start = System.nanoTime();
    TimedResponse timed = new TimedResponse(response, start);
    try {
      chain.doFilter(request, timed);
    } finally {
      timed.stamp();
    }
  }

  private static final class TimedResponse extends OnCommittedResponseWrapper {

    private final long start;

    private boolean stamped;

    TimedResponse(HttpServletResponse response, long start) {
      super(response);
      this.start = start;
    }

    @Override
    protected void onResponseCommitted() {
      stamp();
      disableOnResponseCommitted();
    }

    void stamp() {
      if (!stamped && !isCommitted()) {
        stamped = true;
        double millis = (System.nanoTime() - start) / 1_000_000.0;
        setHeader("Server-Timing", String.format(Locale.ROOT, "total;dur=%.1f", millis));
      }
    }
  }
}
