// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;

import com.matias.TestcontainersConfiguration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.server.PathContainer;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;
import org.springframework.web.util.pattern.PathPattern;

/**
 * Matriz de permisos de AGENTS.md §9: cada ruta contra cada rol (sin token, USER y ADMIN). "Dentro"
 * significa que pasó la autorización; la respuesta puede ser 2xx, 404 o 422 según el cuerpo.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = "matias.guard.min-client-version=0.0.0")
@AutoConfigureMockMvc
class PermissionMatrixTest {

  private enum Who {
    ANONYMOUS,
    USER,
    ADMIN
  }

  private enum Outcome {
    UNAUTHENTICATED,
    FORBIDDEN,
    INSIDE
  }

  @Autowired MockMvc mvc;

  @Autowired
  @Qualifier("requestMappingHandlerMapping")
  RequestMappingHandlerMapping mappings;

  private static RequestPostProcessor as(Who who) {
    String sub = "matrix-" + who + "-" + UUID.randomUUID();
    return switch (who) {
      case USER ->
          jwt().jwt(j -> j.subject(sub)).authorities(new SimpleGrantedAuthority("ROLE_USER"));
      case ADMIN ->
          jwt()
              .jwt(j -> j.subject(sub))
              .authorities(
                  new SimpleGrantedAuthority("ROLE_USER"),
                  new SimpleGrantedAuthority("ROLE_ADMIN"));
      case ANONYMOUS -> request -> request;
    };
  }

  private static Arguments row(
      HttpMethod method, String path, Outcome anonymous, Outcome user, Outcome admin) {
    return Arguments.of(method, path, anonymous, user, admin);
  }

  static Stream<Arguments> routes() {
    String id = UUID.randomUUID().toString();
    Outcome no = Outcome.UNAUTHENTICATED;
    Outcome in = Outcome.INSIDE;
    Outcome denied = Outcome.FORBIDDEN;
    return Stream.of(
        row(HttpMethod.GET, "/v1/health", in, in, in),
        row(HttpMethod.GET, "/v1/me", no, in, in),
        row(HttpMethod.GET, "/v1/me/export", no, in, in),
        row(HttpMethod.GET, "/v1/sync/pull", no, in, in),
        row(HttpMethod.GET, "/v1/sync/stats", no, in, in),
        row(HttpMethod.POST, "/v1/sync/push", no, in, in),
        row(HttpMethod.GET, "/v1/routines/public", no, in, in),
        row(HttpMethod.GET, "/v1/routines/public/" + id, no, in, in),
        row(HttpMethod.POST, "/v1/routines/" + id + "/copy", no, in, in),
        row(HttpMethod.POST, "/v1/admin/catalog/exercises", no, denied, in),
        row(HttpMethod.PATCH, "/v1/admin/catalog/exercises/" + id, no, denied, in),
        row(HttpMethod.POST, "/v1/admin/catalog/exercises/" + id + "/archive", no, denied, in),
        row(HttpMethod.POST, "/v1/admin/routines/" + id + "/unpublish", no, denied, in),
        row(HttpMethod.PATCH, "/v1/me", no, in, in),
        row(HttpMethod.PUT, "/v1/me/consent", no, in, in),
        row(HttpMethod.PUT, "/v1/me/birth-date", no, in, in),
        row(HttpMethod.GET, "/v1/admin/users", no, denied, in),
        row(HttpMethod.POST, "/v1/admin/users", no, denied, in),
        row(HttpMethod.POST, "/v1/admin/users/" + id + "/resend-invitation", no, denied, in),
        row(HttpMethod.POST, "/v1/admin/users/" + id + "/disable", no, denied, in),
        row(HttpMethod.POST, "/v1/admin/users/" + id + "/enable", no, denied, in),
        row(HttpMethod.PUT, "/v1/admin/users/" + id + "/role", no, denied, in),
        row(HttpMethod.DELETE, "/v1/admin/users/" + id, no, denied, in),
        row(HttpMethod.POST, "/v1/coaching/invite-code", no, in, in),
        row(HttpMethod.GET, "/v1/coaching/links", no, in, in),
        row(HttpMethod.POST, "/v1/coaching/links", no, in, in),
        row(HttpMethod.POST, "/v1/coaching/links/" + id + "/accept", no, in, in),
        row(HttpMethod.DELETE, "/v1/coaching/links/" + id, no, in, in),
        row(HttpMethod.GET, "/v1/coaching/changes", no, in, in),
        row(HttpMethod.GET, "/v1/coaching/athletes/" + id + "/sync/pull", no, in, in),
        row(HttpMethod.POST, "/v1/coaching/athletes/" + id + "/sync/push", no, in, in),
        row(HttpMethod.PUT, "/v1/notifications/preferences", no, in, in),
        row(HttpMethod.POST, "/v1/notifications/subscriptions", no, in, in),
        row(HttpMethod.DELETE, "/v1/notifications/subscriptions/" + id, no, in, in));
  }

  @ParameterizedTest(name = "{0} {1}")
  @MethodSource("routes")
  void everyRouteAnswersEachRoleAsDocumented(
      HttpMethod method, String path, Outcome anonymous, Outcome user, Outcome admin)
      throws Exception {
    assertThat(outcomeOf(method, path, Who.ANONYMOUS)).as("anonymous").isEqualTo(anonymous);
    assertThat(outcomeOf(method, path, Who.USER)).as("user").isEqualTo(user);
    assertThat(outcomeOf(method, path, Who.ADMIN)).as("admin").isEqualTo(admin);
  }

  /** Una ruta nueva sin fila en la matriz rompe el build: nadie abre una puerta sin decirlo. */
  @Test
  void everyMappedRouteIsInTheMatrix() {
    // Tienen su propia prueba: borrar la cuenta (abajo) y los trabajos, que piden un secreto.
    Set<String> elsewhere = Set.of("DELETE /v1/me", "POST /internal/jobs/{jobName}");
    List<String> missing =
        mappings.getHandlerMethods().entrySet().stream()
            .filter(e -> e.getValue().getBeanType().getPackageName().startsWith("com.matias"))
            .flatMap(e ->
                e.getKey().getPathPatternsCondition().getPatterns().stream()
                    .flatMap(pattern ->
                        e.getKey().getMethodsCondition().getMethods().stream()
                            .filter(method ->
                                routes().noneMatch(r -> covers(r, method.asHttpMethod(), pattern)))
                            .map(method -> method + " " + pattern)))
            .filter(route -> !elsewhere.contains(route))
            .toList();
    assertThat(missing).isEmpty();
  }

  private static boolean covers(Arguments row, HttpMethod method, PathPattern pattern) {
    Object[] cells = row.get();
    return method.equals(cells[0]) && pattern.matches(PathContainer.parsePath((String) cells[1]));
  }

  @Test
  void deletingTheAccountNeedsAToken() throws Exception {
    assertThat(outcomeOf(HttpMethod.DELETE, "/v1/me", Who.ANONYMOUS))
        .isEqualTo(Outcome.UNAUTHENTICATED);
  }

  @Test
  void adminCannotReadAnotherUsersData() throws Exception {
    // El admin mantiene el catálogo; no ve rutinas privadas de nadie (AGENTS.md §2).
    UUID privateRoutine = UUID.randomUUID();
    int status =
        mvc.perform(
                request(HttpMethod.GET, "/v1/routines/public/{id}", privateRoutine)
                    .with(as(Who.ADMIN)))
            .andReturn()
            .getResponse()
            .getStatus();
    assertThat(status).isEqualTo(404);
  }

  private Outcome outcomeOf(HttpMethod method, String path, Who who) throws Exception {
    MockHttpServletRequestBuilder builder =
        request(method, path)
            .with(as(who))
            .header("Idempotency-Key", UUID.randomUUID().toString())
            .contentType(MediaType.APPLICATION_JSON)
            .content("{}");
    int status = mvc.perform(builder).andReturn().getResponse().getStatus();
    return switch (status) {
      case 401 -> Outcome.UNAUTHENTICATED;
      case 403 -> Outcome.FORBIDDEN;
      default -> {
        assertThat(status).as("%s %s as %s", method, path, who).isLessThan(500);
        yield Outcome.INSIDE;
      }
    };
  }
}
