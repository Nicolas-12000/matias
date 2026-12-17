// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.shared.jobs.ScheduledJob;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Disparador HTTP de los trabajos programados para fuera de AWS (AGENTS.md §11). Protegido con un
 * secreto compartido; sin secreto configurado la ruta no existe. En AWS la entrada es la Lambda
 * programada y esta ruta no se expone.
 */
@RestController
@RequestMapping("/internal/jobs")
class InternalJobsController {

  private final List<ScheduledJob> jobs;

  private final byte[] secret;

  InternalJobsController(List<ScheduledJob> jobs, @Value("${matias.jobs.secret:}") String secret) {
    this.jobs = jobs;
    this.secret = secret.getBytes(StandardCharsets.UTF_8);
  }

  @PostMapping("/{jobName}")
  ResponseEntity<Void> run(
      @PathVariable String jobName,
      @RequestHeader(name = "X-Jobs-Secret", required = false) String provided) {
    if (secret.length == 0) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }
    byte[] given = provided == null ? new byte[0] : provided.getBytes(StandardCharsets.UTF_8);
    // Comparación en tiempo constante: no se filtra el secreto por el tiempo de respuesta.
    if (!MessageDigest.isEqual(secret, given)) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }
    var matching = jobs.stream().filter(j -> j.name().equals(jobName)).toList();
    if (matching.isEmpty()) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND).build();
    }
    matching.forEach(ScheduledJob::run);
    return ResponseEntity.noContent().build();
  }
}
