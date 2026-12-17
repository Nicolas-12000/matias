// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.notifications.application.PushSender;
import com.matias.notifications.domain.PushSubscription;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.PrivateKey;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPrivateKeySpec;
import java.time.Clock;
import java.time.Duration;
import java.util.Base64;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;

/**
 * Web Push con VAPID (RFC 8292) usando solo el JDK y sin carga útil (ADR-008). Firma un JWT ES256
 * por petición y trata 404 y 410 como suscripción muerta. Solo se activa con llave privada
 * configurada; sin ella queda el emisor que escribe en el log.
 */
@Component
@ConditionalOnExpression("!'${matias.push.vapid.private-key:}'.isEmpty()")
class VapidWebPushSender implements PushSender {

  private static final Logger log = LoggerFactory.getLogger(VapidWebPushSender.class);

  private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

  /** Vida del token y del mensaje: 12 h, por debajo del máximo de 24 h de la RFC. */
  private static final long LIFETIME_SECONDS = 12 * 3600;

  private final String publicKey;

  private final PrivateKey privateKey;

  private final String subject;

  private final Clock clock;

  private final HttpClient http =
      HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

  @Autowired
  VapidWebPushSender(
      @Value("${matias.push.vapid.public-key}") String publicKey,
      @Value("${matias.push.vapid.private-key}") String privateKey,
      @Value("${matias.push.vapid.subject}") String subject) {
    this(publicKey, privateKey, subject, Clock.systemUTC());
  }

  VapidWebPushSender(String publicKey, String privateKey, String subject, Clock clock) {
    if (subject.contains("\"") || subject.contains("\\")) {
      throw new IllegalArgumentException("Invalid VAPID subject");
    }
    this.publicKey = publicKey;
    this.privateKey = parsePrivateKey(privateKey);
    this.subject = subject;
    this.clock = clock;
  }

  @Override
  public Result send(PushSubscription subscription) {
    try {
      URI endpoint = URI.create(subscription.endpoint());
      HttpRequest request =
          HttpRequest.newBuilder(endpoint)
              .timeout(Duration.ofSeconds(5))
              .header("Authorization", "vapid t=" + token(endpoint) + ", k=" + publicKey)
              .header("TTL", String.valueOf(LIFETIME_SECONDS))
              .POST(HttpRequest.BodyPublishers.noBody())
              .build();
      int status = http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
      if (status == 404 || status == 410) {
        return Result.GONE;
      }
      if (status / 100 == 2) {
        return Result.SENT;
      }
      log.warn("Push service answered {} for subscription {}", status, subscription.id());
      return Result.FAILED;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      return Result.FAILED;
    } catch (Exception e) {
      log.warn("Push send failed for subscription {}: {}", subscription.id(), e.toString());
      return Result.FAILED;
    }
  }

  private String token(URI endpoint) throws GeneralSecurityException {
    String audience = endpoint.getScheme() + "://" + endpoint.getAuthority();
    String header =
        B64.encodeToString("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
    String claims =
        "{\"aud\":\"%s\",\"exp\":%d,\"sub\":\"%s\"}"
            .formatted(audience, clock.instant().getEpochSecond() + LIFETIME_SECONDS, subject);
    String signingInput =
        header + "." + B64.encodeToString(claims.getBytes(StandardCharsets.UTF_8));
    // P1363 es el formato R||S que exige JOSE; evita convertir desde DER.
    Signature signature = Signature.getInstance("SHA256withECDSAinP1363Format");
    signature.initSign(privateKey);
    signature.update(signingInput.getBytes(StandardCharsets.UTF_8));
    return signingInput + "." + B64.encodeToString(signature.sign());
  }

  private static PrivateKey parsePrivateKey(String base64Scalar) {
    try {
      AlgorithmParameters params = AlgorithmParameters.getInstance("EC");
      params.init(new ECGenParameterSpec("secp256r1"));
      ECParameterSpec curve = params.getParameterSpec(ECParameterSpec.class);
      BigInteger scalar = new BigInteger(1, Base64.getUrlDecoder().decode(base64Scalar));
      return KeyFactory.getInstance("EC").generatePrivate(new ECPrivateKeySpec(scalar, curve));
    } catch (GeneralSecurityException | IllegalArgumentException e) {
      throw new IllegalStateException("MATIAS_VAPID_PRIVATE_KEY is not a valid P-256 key", e);
    }
  }

  /** Llave pública sin comprimir (65 bytes) en base64url: el valor de {@code k=} y de la web. */
  static String encodePublicKey(ECPublicKey key) {
    byte[] out = new byte[65];
    out[0] = 4;
    System.arraycopy(fixed32(key.getW().getAffineX()), 0, out, 1, 32);
    System.arraycopy(fixed32(key.getW().getAffineY()), 0, out, 33, 32);
    return B64.encodeToString(out);
  }

  /** Escalar privado de 32 bytes: el formato en que se guarda la llave privada VAPID. */
  static byte[] scalarBytes(ECPrivateKey key) {
    return fixed32(key.getS());
  }

  private static byte[] fixed32(BigInteger value) {
    byte[] raw = value.toByteArray();
    byte[] out = new byte[32];
    int copy = Math.min(raw.length, 32);
    System.arraycopy(raw, raw.length - copy, out, 32 - copy, copy);
    return out;
  }
}
