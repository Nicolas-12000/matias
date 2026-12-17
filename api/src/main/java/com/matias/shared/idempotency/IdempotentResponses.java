// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.idempotency;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/**
 * Arma la respuesta HTTP de una acción de categoría C: valida la llave, calcula el hash del cuerpo
 * y delega en {@link IdempotencyGate}. Evita repetir esto en cada controlador.
 */
@Component
public class IdempotentResponses {

  private final IdempotencyGate gate;

  private final JsonMapper json;

  IdempotentResponses(IdempotencyGate gate, JsonMapper json) {
    this.gate = gate;
    this.json = json;
  }

  public ResponseEntity<String> run(
      UUID ownerId, String key, Object request, int status, Supplier<Object> action) {
    String idempotencyKey = requireUuid(key);
    StoredResponse stored =
        gate.run(
            ownerId,
            idempotencyKey,
            hash(request),
            () -> new StoredResponse(status, json.writeValueAsString(action.get())));
    return ResponseEntity.status(stored.status())
        .contentType(MediaType.APPLICATION_JSON)
        .body(stored.body());
  }

  private static String requireUuid(String key) {
    try {
      return UUID.fromString(key).toString();
    } catch (IllegalArgumentException | NullPointerException ex) {
      throw new RuleViolationException(
          ErrorCode.VALIDATION_FAILED, "Idempotency-Key header must be a UUID");
    }
  }

  private String hash(Object request) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(json.writeValueAsString(request).getBytes(StandardCharsets.UTF_8));
      return HexFormat.of().formatHex(digest);
    } catch (NoSuchAlgorithmException ex) {
      throw new IllegalStateException(ex);
    }
  }
}
