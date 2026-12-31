// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import com.matias.shared.error.ErrorCode;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Primeros filtros de la cadena (AGENTS.md §10.3), del más barato al más caro. Quien falla uno sale
 * sin tocar los siguientes ni la base: 1 forma, 2 expulsados, 3 carga en vuelo y la versión mínima
 * del cliente. El token (4) y el contenido (5) los validan Spring Security y MVC.
 */
final class RequestGuardFilter extends OncePerRequestFilter {

  /** Peticiones en curso de esta instancia (load shedding). */
  private final AtomicInteger inFlight = new AtomicInteger();

  private static final Set<String> BODY_METHODS = Set.of("POST", "PUT", "PATCH");

  private final BurstGuard burst;

  private final GuardSettings settings;

  RequestGuardFilter(BurstGuard burst, GuardSettings settings) {
    this.burst = burst;
    this.settings = settings;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request, HttpServletResponse response, FilterChain chain)
      throws ServletException, IOException {
    String ipKey = "ip:" + hash(request.getRemoteAddr());
    boolean anonymous = request.getHeader(HttpHeaders.AUTHORIZATION) == null;

    if (rejectShape(request, response)) {
      return;
    }
    Optional<Duration> blocked = burst.blockedFor(ipKey);
    if (blocked.isEmpty() && anonymous) {
      blocked = burst.recordRequest(ipKey);
    }
    if (blocked.isPresent()) {
      reject(response, ErrorCode.TEMPORARILY_BLOCKED, blocked.get(), "ip temporarily blocked");
      return;
    }
    if (inFlight.incrementAndGet() > settings.maxInFlight()) {
      inFlight.decrementAndGet();
      reject(response, ErrorCode.SERVICE_BUSY, Duration.ofSeconds(5), "instance saturated");
      return;
    }
    try {
      if (isOutdated(request.getHeader("X-Client-Version"))) {
        ProblemResponses.write(response, ErrorCode.CLIENT_UPDATE_REQUIRED, "client too old");
        return;
      }
      chain.doFilter(request, response);
    } finally {
      inFlight.decrementAndGet();
      int status = response.getStatus();
      if (status == 401 || status == 404) {
        burst.recordFailure(ipKey);
      }
    }
  }

  private boolean rejectShape(HttpServletRequest request, HttpServletResponse response)
      throws IOException {
    if (BODY_METHODS.contains(request.getMethod())) {
      // Un cuerpo por partes no dice cuánto mide y se saltaría el tope. En Lambda llega entero y
      // con su tamaño.
      if (request.getHeader(HttpHeaders.TRANSFER_ENCODING) != null) {
        ProblemResponses.write(response, ErrorCode.VALIDATION_FAILED, 411, "undeclared body size");
        return true;
      }
      long length = request.getContentLengthLong();
      if (length > settings.maxBodyBytes()) {
        ProblemResponses.write(response, ErrorCode.VALIDATION_FAILED, 413, "body too large");
        return true;
      }
      String type = request.getContentType();
      // Sin cuerpo (copiar una rutina, archivar) no hay tipo que revisar.
      boolean hasBody = length > 0 || (length < 0 && type != null);
      if (hasBody && (type == null || !MediaType.parseMediaType(type).isCompatibleWith(JSON))) {
        ProblemResponses.write(
            response, ErrorCode.VALIDATION_FAILED, 415, "unsupported content type");
        return true;
      }
    }
    return false;
  }

  private static final MediaType JSON = MediaType.APPLICATION_JSON;

  private void reject(HttpServletResponse response, ErrorCode code, Duration retry, String why)
      throws IOException {
    response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(Math.max(1, retry.toSeconds())));
    ProblemResponses.write(response, code, why);
  }

  /** Compara major.minor.patch; un valor ilegible no bloquea (la versión es solo una ayuda). */
  boolean isOutdated(String header) {
    if (header == null) {
      return false;
    }
    int[] have = parse(header);
    int[] min = parse(settings.minClientVersion());
    if (have == null || min == null) {
      return false;
    }
    for (int i = 0; i < 3; i++) {
      if (have[i] != min[i]) {
        return have[i] < min[i];
      }
    }
    return false;
  }

  private static int[] parse(String version) {
    String[] parts = version.split("[.+-]", 4);
    if (parts.length < 3) {
      return null;
    }
    try {
      return new int[] {
        Integer.parseInt(parts[0]), Integer.parseInt(parts[1]), Integer.parseInt(parts[2])
      };
    } catch (NumberFormatException ex) {
      return null;
    }
  }

  static String hash(String value) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest((value == null ? "" : value).getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest, 0, 8);
    } catch (java.security.NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
  }
}
