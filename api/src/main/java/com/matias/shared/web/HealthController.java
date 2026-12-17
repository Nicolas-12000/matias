// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.web;

import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Liveness: no toca la base de datos. */
@RestController
class HealthController {

  @GetMapping("/v1/health")
  Map<String, String> health() {
    return Map.of("status", "UP");
  }
}
