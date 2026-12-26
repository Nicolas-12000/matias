// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import static org.assertj.core.api.Assertions.assertThat;

import com.amazonaws.services.lambda.runtime.Context;
import com.matias.shared.jobs.ScheduledJob;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.lang.reflect.Proxy;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.zip.GZIPInputStream;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.postgresql.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Eventos reales de una Function URL (formato 2.0) contra la aplicación completa. */
class ApiLambdaTest {

  private static final JsonMapper JSON = JsonMapper.shared();
  private static final String ORIGIN = "https://web.example";
  private static final PostgreSQLContainer DB =
      new PostgreSQLContainer(DockerImageName.parse("postgres:latest"));

  private static final Context CONTEXT =
      (Context)
          Proxy.newProxyInstance(
              Context.class.getClassLoader(),
              new Class<?>[] {Context.class},
              (proxy, method, args) ->
                  method.getReturnType() == int.class
                      ? 10_000
                      : method.getReturnType() == String.class ? "test" : null);

  private static HttpServer issuer;
  private static String issuerUrl;
  private static RSAKey key;
  private static ApiLambda api;

  @BeforeAll
  static void start() throws Exception {
    DB.start();
    Flyway.configure()
        .dataSource(DB.getJdbcUrl(), DB.getUsername(), DB.getPassword())
        .outOfOrder(true)
        .locations("classpath:db/migration/*/postgres")
        .load()
        .migrate();
    key = new RSAKeyGenerator(2048).keyID("k").generate();
    issuer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    issuerUrl = "http://127.0.0.1:" + issuer.getAddress().getPort();
    serve(
        "/.well-known/openid-configuration",
        "{\"issuer\":\"%s\",\"jwks_uri\":\"%s/jwks\",\"subject_types_supported\":[\"public\"]}"
            .formatted(issuerUrl, issuerUrl));
    serve("/jwks", new JWKSet(key.toPublicJWK()).toString());
    issuer.start();
    settings().forEach(System::setProperty);
    api = new ApiLambda();
  }

  @AfterAll
  static void stop() {
    settings().keySet().forEach(System::clearProperty);
    issuer.stop(0);
    DB.stop();
  }

  private static Map<String, String> settings() {
    return Map.of(
        "spring.datasource.url",
        DB.getJdbcUrl(),
        // En AWS es el conector de DSQL; aquí la base es PostgreSQL.
        "spring.datasource.driver-class-name",
        "org.postgresql.Driver",
        "spring.datasource.username",
        DB.getUsername(),
        "spring.datasource.password",
        DB.getPassword(),
        "spring.security.oauth2.resourceserver.jwt.issuer-uri",
        issuerUrl,
        "matias.cors.allowed-origin",
        ORIGIN,
        "matias.consent.current-version",
        "2026-12");
  }

  private static void serve(String path, String body) {
    issuer.createContext(
        path,
        exchange -> {
          exchange.getResponseHeaders().add("Content-Type", "application/json");
          byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
          exchange.sendResponseHeaders(200, bytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bytes);
          }
        });
  }

  private static String token() throws Exception {
    SignedJWT jwt =
        new SignedJWT(
            new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("k").build(),
            new JWTClaimsSet.Builder()
                .issuer(issuerUrl)
                .subject(UUID.randomUUID().toString())
                .expirationTime(Date.from(Instant.now().plusSeconds(600)))
                .build());
    jwt.sign(new RSASSASigner(key));
    return "Bearer " + jwt.serialize();
  }

  private static JsonNode call(
      String method, String path, String query, Map<String, String> headers, String body)
      throws Exception {
    Map<String, String> all = new LinkedHashMap<>(headers);
    all.put("host", "abc.lambda-url.us-east-1.on.aws");
    if (body != null) {
      all.put("content-length", String.valueOf(body.getBytes(StandardCharsets.UTF_8).length));
    }
    Map<String, Object> event = new LinkedHashMap<>();
    event.put("version", "2.0");
    event.put("routeKey", "$default");
    event.put("rawPath", path);
    event.put("rawQueryString", query);
    event.put("headers", all);
    event.put(
        "requestContext",
        Map.of(
            "accountId", "anonymous",
            "apiId", "abc",
            "domainName", "abc.lambda-url.us-east-1.on.aws",
            "http",
                Map.of(
                    "method", method,
                    "path", path,
                    "protocol", "HTTP/1.1",
                    "sourceIp", "203.0.113.7",
                    "userAgent", "test"),
            "requestId", "r",
            "routeKey", "$default",
            "stage", "$default",
            "timeEpoch", 1_766_000_000_000L));
    if (body != null) {
      event.put("body", Base64.getEncoder().encodeToString(body.getBytes(StandardCharsets.UTF_8)));
    }
    event.put("isBase64Encoded", body != null);
    ByteArrayOutputStream out = new ByteArrayOutputStream();
    api.handleRequest(new ByteArrayInputStream(JSON.writeValueAsBytes(event)), out, CONTEXT);
    return JSON.readTree(out.toByteArray());
  }

  private static JsonNode body(JsonNode response) {
    return JSON.readTree(response.get("body").asString());
  }

  @Test
  void answersHealthWithTheSecurityHeaders() throws Exception {
    JsonNode response = call("GET", "/v1/health", "", Map.of(), null);
    assertThat(response.get("statusCode").asInt()).isEqualTo(200);
    assertThat(response.toString()).contains("default-src 'none'").contains("no-store");
  }

  @Test
  void withoutATokenNothingIsServed() throws Exception {
    JsonNode response = call("GET", "/v1/me", "", Map.of(), null);
    assertThat(response.get("statusCode").asInt()).isEqualTo(401);
    assertThat(body(response).get("code").asString()).isEqualTo("AUTH_TOKEN_EXPIRED");
  }

  @Test
  void aSignedInPersonAcceptsThePolicyAndSyncs() throws Exception {
    var headers = Map.of("authorization", token(), "content-type", "application/json");
    JsonNode me = call("GET", "/v1/me", "", headers, null);
    assertThat(me.get("statusCode").asInt()).as(me.toString()).isEqualTo(200);
    assertThat(call("GET", "/v1/sync/pull", "limit=1", headers, null).get("statusCode").asInt())
        .isEqualTo(403);
    JsonNode consent = call("PUT", "/v1/me/consent", "", headers, "{\"version\":\"2026-12\"}");
    assertThat(consent.get("statusCode").asInt()).as(consent.toString()).isBetween(200, 204);

    String op =
        """
        {"operations":[{"opId":"%s","entity":"bodyWeightEntry","action":"UPSERT","entityId":"%s",
        "clientUpdatedAt":"2026-12-01T10:00:00Z","payload":{"localDate":"2026-12-01","weightKg":80.5}}]}
        """
            .formatted(UUID.randomUUID(), UUID.randomUUID());
    JsonNode push = call("POST", "/v1/sync/push", "", headers, op);
    assertThat(push.get("statusCode").asInt()).as(push.toString()).isEqualTo(200);
    assertThat(body(push).at("/results/0/status").asString()).isEqualTo("APPLIED");
    JsonNode pull = call("GET", "/v1/sync/pull", "", headers, null);
    assertThat(pull.get("statusCode").asInt()).isEqualTo(200);
  }

  @Test
  void bigAnswersTravelCompressedAndSmallOnesDoNot() throws Exception {
    Map<String, String> headers = new LinkedHashMap<>();
    headers.put("authorization", token());
    headers.put("content-type", "application/json");
    call("PUT", "/v1/me/consent", "", headers, "{\"version\":\"2026-12\"}");
    String ops =
        IntStream.rangeClosed(1, 28)
            .mapToObj(day ->
                "{\"opId\":\"%s\",\"entity\":\"bodyWeightEntry\",\"action\":\"UPSERT\",\"entityId\":\"%s\",\"clientUpdatedAt\":\"2026-12-01T10:00:00Z\",\"payload\":{\"localDate\":\"2026-11-%02d\",\"weightKg\":80}}"
                    .formatted(UUID.randomUUID(), UUID.randomUUID(), day))
            .collect(Collectors.joining(","));
    call("POST", "/v1/sync/push", "", headers, "{\"operations\":[" + ops + "]}");

    JsonNode plain = call("GET", "/v1/sync/pull", "", headers, null);
    headers.put("accept-encoding", "gzip, deflate, br");
    JsonNode packed = call("GET", "/v1/sync/pull", "", headers, null);
    assertThat(packed.toString()).containsIgnoringCase("\"content-encoding\"");
    assertThat(packed.get("isBase64Encoded").asBoolean()).isTrue();
    byte[] bytes = Base64.getDecoder().decode(packed.get("body").asString());
    String unpacked =
        new String(
            new GZIPInputStream(new ByteArrayInputStream(bytes)).readAllBytes(),
            StandardCharsets.UTF_8);
    assertThat(unpacked).isEqualTo(plain.get("body").asString());
    assertThat(bytes.length).isLessThan(unpacked.length() / 3);

    JsonNode health = call("GET", "/v1/health", "", headers, null);
    assertThat(health.toString()).doesNotContainIgnoringCase("content-encoding");
  }

  @Test
  void theWebMayCallItFromItsOwnAddressOnly() throws Exception {
    var ask = Map.of("origin", ORIGIN, "access-control-request-method", "GET");
    JsonNode allowed = call("OPTIONS", "/v1/me", "", ask, null);
    assertThat(allowed.get("statusCode").asInt()).isEqualTo(200);
    assertThat(allowed.toString()).contains(ORIGIN);
    var other = Map.of("origin", "https://evil.example", "access-control-request-method", "GET");
    assertThat(call("OPTIONS", "/v1/me", "", other, null).get("statusCode").asInt()).isEqualTo(403);
  }

  @Test
  void theWrongContentTypeStopsAtTheFirstFilter() throws Exception {
    JsonNode response =
        call("POST", "/v1/sync/push", "", Map.of("content-type", "text/plain"), "hola");
    assertThat(response.get("statusCode").asInt()).isEqualTo(415);
  }

  @Test
  void theJobsFunctionFindsItsJobsInTheSameApplication() {
    assertThat(ApiLambda.context().getBeansOfType(ScheduledJob.class).values())
        .extracting(ScheduledJob::name)
        .contains("daily-notifications", "cleanup");
  }
}
