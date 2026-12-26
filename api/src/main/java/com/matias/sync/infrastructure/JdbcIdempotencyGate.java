// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.sync.infrastructure;

import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.RuleViolationException;
import com.matias.shared.idempotency.IdempotencyGate;
import com.matias.shared.idempotency.StoredResponse;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
class JdbcIdempotencyGate implements IdempotencyGate {

  // Inserta la llave, o reinicia una vencida. 0 filas = la llave sigue vigente y ya existe.
  private static final String CLAIM =
      """
      INSERT INTO sync_idempotency_keys (owner_id, key, request_hash, response_status, response_body, expires_at)
      VALUES (:owner, :key, :hash, 0, '', now() + interval '24 hours')
      ON CONFLICT (owner_id, key) DO UPDATE
      SET request_hash = EXCLUDED.request_hash, response_status = 0, response_body = '',
          expires_at = EXCLUDED.expires_at
      WHERE sync_idempotency_keys.expires_at <= now()
      """;

  private static final String FIND =
      """
      SELECT request_hash, response_status, response_body FROM sync_idempotency_keys
      WHERE owner_id = :owner AND key = :key
      """;

  private static final String COMPLETE =
      """
      UPDATE sync_idempotency_keys SET response_status = :status, response_body = :body
      WHERE owner_id = :owner AND key = :key
      """;

  private record Saved(String requestHash, int status, String body) {}

  private final JdbcClient jdbc;

  private final TransactionTemplate tx;

  JdbcIdempotencyGate(JdbcClient jdbc, TransactionTemplate tx) {
    this.jdbc = jdbc;
    // La acción puede llamar a Cognito: con los 5 s de siempre, una respuesta lenta desharía la
    // llave
    // después de crear la cuenta.
    this.tx = new TransactionTemplate(tx.getTransactionManager());
    this.tx.setTimeout(9);
  }

  @Override
  public StoredResponse run(
      UUID ownerId, String key, String requestHash, Supplier<StoredResponse> action) {
    // Llave y acción van en la misma transacción: dos peticiones iguales a la vez se serializan por
    // la llave única.
    return tx.execute(status -> {
      int claimed =
          jdbc.sql(CLAIM)
              .param("owner", ownerId)
              .param("key", key)
              .param("hash", requestHash)
              .update();
      if (claimed == 0) {
        Saved saved =
            jdbc.sql(FIND)
                .param("owner", ownerId)
                .param("key", key)
                .query((rs, row) ->
                    new Saved(
                        rs.getString("request_hash"),
                        rs.getInt("response_status"),
                        rs.getString("response_body")))
                .single();
        if (!saved.requestHash().equals(requestHash)) {
          throw new RuleViolationException(
              ErrorCode.IDEMPOTENCY_KEY_REUSED,
              "Idempotency key was already used with a different request body");
        }
        return new StoredResponse(saved.status(), saved.body());
      }
      StoredResponse response = action.get();
      jdbc.sql(COMPLETE)
          .param("owner", ownerId)
          .param("key", key)
          .param("status", response.status())
          .param("body", response.body())
          .update();
      return response;
    });
  }
}
