// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.domain;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.net.URI;
import java.util.List;
import java.util.Locale;

/**
 * El servidor hace POST a esta URL cuando envía un aviso: si la aceptara cualquiera, un usuario
 * podría usar la API para llamar a direcciones internas (SSRF, AGENTS.md §10.6). Solo se aceptan
 * https y los servicios de push de los navegadores.
 */
public final class PushEndpoint {

  private static final List<String> ALLOWED_SUFFIXES =
      List.of(
          "fcm.googleapis.com",
          // Chromium fuera del canal estable, como Brave en algunos Android.
          "jmt17.google.com",
          "android.googleapis.com",
          "updates.push.services.mozilla.com",
          "push.apple.com",
          "notify.windows.com");

  private PushEndpoint() {}

  public static void validate(String endpoint) {
    try {
      URI uri = URI.create(endpoint);
      String host = uri.getHost() == null ? "" : uri.getHost().toLowerCase(Locale.ROOT);
      boolean allowed =
          "https".equals(uri.getScheme())
              && uri.getUserInfo() == null
              && uri.getPort() == -1
              && ALLOWED_SUFFIXES.stream().anyMatch(s -> host.equals(s) || host.endsWith("." + s));
      if (!allowed) {
        throw invalid();
      }
    } catch (IllegalArgumentException ex) {
      throw invalid();
    }
  }

  private static RuleViolationException invalid() {
    return new RuleViolationException(
        ErrorCode.VALIDATION_FAILED, "endpoint must be an https URL of a known push service");
  }
}
