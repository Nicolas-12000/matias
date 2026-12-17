// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.matias.notifications.application.PushSender;
import com.matias.notifications.domain.PushSubscription;
import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * RFC 8292: el encabezado VAPID es verificable con la llave pública y el envío mapea los códigos.
 */
class VapidWebPushSenderTest {

  private static final Instant NOW = Instant.parse("2026-12-17T10:00:00Z");

  private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();

  private HttpServer server;

  private final AtomicReference<com.sun.net.httpserver.Headers> seen = new AtomicReference<>();

  private int status = 201;

  private KeyPair pair;

  private VapidWebPushSender sender;

  @BeforeEach
  void start() throws Exception {
    KeyPairGenerator generator = KeyPairGenerator.getInstance("EC");
    generator.initialize(new ECGenParameterSpec("secp256r1"));
    pair = generator.generateKeyPair();
    server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/push",
        exchange -> {
          seen.set(exchange.getRequestHeaders());
          exchange.sendResponseHeaders(status, -1);
          exchange.close();
        });
    server.start();
    ECPublicKey pub = (ECPublicKey) pair.getPublic();
    ECPrivateKey priv = (ECPrivateKey) pair.getPrivate();
    sender =
        new VapidWebPushSender(
            VapidWebPushSender.encodePublicKey(pub),
            B64.encodeToString(VapidWebPushSender.scalarBytes(priv)),
            "mailto:owner@example.org",
            Clock.fixed(NOW, ZoneOffset.UTC));
  }

  @AfterEach
  void stop() {
    server.stop(0);
  }

  private PushSubscription subscription() {
    String endpoint = "http://127.0.0.1:" + server.getAddress().getPort() + "/push";
    return new PushSubscription(UUID.randomUUID(), UUID.randomUUID(), endpoint, "k", "a");
  }

  @Test
  void authorizationIsASignedVapidTokenForTheEndpointOrigin() throws Exception {
    assertThat(sender.send(subscription())).isEqualTo(PushSender.Result.SENT);

    String authorization = seen.get().getFirst("Authorization");
    assertThat(authorization).startsWith("vapid t=").contains(", k=");
    String token = authorization.substring("vapid t=".length(), authorization.indexOf(','));
    String[] parts = token.split("\\.");
    assertThat(parts).hasSize(3);
    String header = new String(Base64.getUrlDecoder().decode(parts[0]));
    String claims = new String(Base64.getUrlDecoder().decode(parts[1]));
    assertThat(header).contains("\"alg\":\"ES256\"");
    assertThat(claims)
        .contains("\"aud\":\"http://127.0.0.1:" + server.getAddress().getPort() + "\"")
        .contains("\"sub\":\"mailto:owner@example.org\"")
        .contains("\"exp\":" + (NOW.getEpochSecond() + 12 * 3600));

    Signature verify = Signature.getInstance("SHA256withECDSAinP1363Format");
    verify.initVerify(pair.getPublic());
    verify.update((parts[0] + "." + parts[1]).getBytes());
    assertThat(verify.verify(Base64.getUrlDecoder().decode(parts[2]))).isTrue();

    String key = authorization.substring(authorization.indexOf(", k=") + 4);
    assertThat(Base64.getUrlDecoder().decode(key)).hasSize(65).startsWith((byte) 4);
  }

  @Test
  void theRequestHasATtlAndNoBody() {
    sender.send(subscription());

    assertThat(seen.get().getFirst("TTL")).isEqualTo("43200");
    assertThat(seen.get().getFirst("Content-length")).isIn(null, "0");
  }

  @Test
  void goneAndNotFoundMeanTheSubscriptionIsDead() {
    status = 410;
    assertThat(sender.send(subscription())).isEqualTo(PushSender.Result.GONE);
    status = 404;
    assertThat(sender.send(subscription())).isEqualTo(PushSender.Result.GONE);
  }

  @Test
  void otherFailuresAreFailedAndAnUnreachableServerNeverThrows() {
    status = 500;
    assertThat(sender.send(subscription())).isEqualTo(PushSender.Result.FAILED);
    server.stop(0);
    assertThat(sender.send(subscription())).isEqualTo(PushSender.Result.FAILED);
  }
}
