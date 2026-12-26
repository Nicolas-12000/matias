// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityProviderAdmin;
import com.matias.identity.domain.AccountStatus;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.MatiasException;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** El adaptador contra un Cognito falso por HTTP: qué se le pide y cómo se leen sus respuestas. */
class CognitoIdentityProviderAdminTest {

  /** Cumple la política del pool y se lee igual dentro de un correo en HTML. */
  private static final String TEMPORARY = "([A-Z][a-z]{2}[2-9]-){3}[A-Z][a-z]{2}[2-9]";

  private static final String POOL = "us-east-1_test";
  private static final String SUB = "0193f6c2-0000-7000-8000-000000000001";

  private record Call(String operation, JsonNode body) {}

  private record Reply(int status, String body) {}

  private final List<Call> calls = new ArrayList<>();
  private final Map<String, Reply> replies = new HashMap<>();
  private HttpServer server;
  private CognitoIdentityProviderAdmin provider;

  @BeforeEach
  void start() throws IOException {
    server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    server.createContext(
        "/",
        exchange -> {
          String target = exchange.getRequestHeaders().getFirst("X-Amz-Target");
          String operation = target.substring(target.indexOf('.') + 1);
          calls.add(
              new Call(
                  operation,
                  JsonMapper.shared().readTree(exchange.getRequestBody().readAllBytes())));
          Reply reply = replies.getOrDefault(operation, new Reply(200, "{}"));
          byte[] bytes = reply.body().getBytes(StandardCharsets.UTF_8);
          exchange.getResponseHeaders().add("Content-Type", "application/x-amz-json-1.1");
          exchange.sendResponseHeaders(reply.status(), bytes.length);
          exchange.getResponseBody().write(bytes);
          exchange.close();
        });
    server.start();
    provider =
        new CognitoIdentityProviderAdmin(
            CognitoIdentityProviderClient.builder()
                .endpointOverride(URI.create("http://localhost:" + server.getAddress().getPort()))
                .region(Region.US_EAST_1)
                .credentialsProvider(
                    StaticCredentialsProvider.create(AwsBasicCredentials.create("test", "test")))
                .httpClientBuilder(UrlConnectionHttpClient.builder())
                .build(),
            POOL);
  }

  @AfterEach
  void stop() {
    server.stop(0);
  }

  private static String attributes(String email) {
    return """
    [{"Name":"sub","Value":"%s"},{"Name":"email","Value":"%s"},{"Name":"name","Value":"Ana"}]\
    """
        .formatted(SUB, email);
  }

  private static String user(String status, boolean enabled) {
    return """
    {"Username":"%s","Attributes":%s,"Enabled":%s,"UserStatus":"%s","UserCreateDate":1766500000}\
    """
        .formatted(SUB, attributes("ana@example.com"), enabled, status);
  }

  private void existing(String status, boolean enabled) {
    replies.put(
        "AdminGetUser",
        new Reply(200, user(status, enabled).replace("\"Attributes\"", "\"UserAttributes\"")));
  }

  private void fails(String operation, String error) {
    replies.put(
        operation,
        new Reply(400, "{\"__type\":\"%s\",\"message\":\"ana@example.com\"}".formatted(error)));
  }

  private List<String> operations() {
    return calls.stream().map(Call::operation).toList();
  }

  @Test
  void invitesByEmailWithTheAddressVerifiedAndPutsAdminsInTheirGroup() {
    replies.put(
        "AdminCreateUser",
        new Reply(200, "{\"User\":%s}".formatted(user("FORCE_CHANGE_PASSWORD", true))));

    var account = provider.createUser("ana@example.com", "Ana", Role.ADMIN);

    assertThat(account.subject()).isEqualTo(SUB);
    assertThat(account.status()).isEqualTo(AccountStatus.INVITED);
    assertThat(account.role()).isEqualTo(Role.ADMIN);
    assertThat(operations()).containsExactly("AdminCreateUser", "AdminAddUserToGroup");
    JsonNode body = calls.getFirst().body();
    assertThat(body.get("UserPoolId").asString()).isEqualTo(POOL);
    assertThat(body.get("Username").asString()).isEqualTo("ana@example.com");
    assertThat(body.get("DesiredDeliveryMediums").get(0).asString()).isEqualTo("EMAIL");
    // Sin MessageAction Cognito envía el correo.
    assertThat(body.has("MessageAction")).isFalse();
    assertThat(body.get("TemporaryPassword").asString()).matches(TEMPORARY);
    assertThat(body.get("UserAttributes").toString())
        .contains("{\"Name\":\"email_verified\",\"Value\":\"true\"}");
    assertThat(calls.getLast().body().get("GroupName").asString()).isEqualTo("admin");
  }

  @Test
  void resendsToTheEmailOnlyWhileInvited() {
    existing("FORCE_CHANGE_PASSWORD", true);
    provider.resendInvitation(SUB);
    JsonNode body = calls.getLast().body();
    assertThat(calls.getLast().operation()).isEqualTo("AdminCreateUser");
    assertThat(body.get("Username").asString()).isEqualTo("ana@example.com");
    assertThat(body.get("MessageAction").asString()).isEqualTo("RESEND");
    assertThat(body.get("TemporaryPassword").asString()).matches(TEMPORARY);

    calls.clear();
    existing("CONFIRMED", true);
    assertThatThrownBy(() -> provider.resendInvitation(SUB))
        .extracting(e -> ((MatiasException) e).code())
        .isEqualTo(ErrorCode.INVITATION_NOT_RESENDABLE);
    assertThat(operations()).doesNotContain("AdminCreateUser");
  }

  @Test
  void disablingAlsoClosesTheSessions() {
    provider.setEnabled(SUB, false);
    provider.setEnabled(SUB, true);
    assertThat(operations())
        .containsExactly("AdminDisableUser", "AdminUserGlobalSignOut", "AdminEnableUser");
  }

  @Test
  void readsStateAndRoleAndAMissingAccountIsEmpty() {
    existing("CONFIRMED", false);
    replies.put(
        "AdminListGroupsForUser", new Reply(200, "{\"Groups\":[{\"GroupName\":\"admin\"}]}"));
    var account = provider.findUser(SUB).orElseThrow();
    assertThat(account.status()).isEqualTo(AccountStatus.DISABLED);
    assertThat(account.role()).isEqualTo(Role.ADMIN);
    assertThat(account.email()).isEqualTo("ana@example.com");

    fails("AdminGetUser", "UserNotFoundException");
    assertThat(provider.findUser(SUB)).isEmpty();
  }

  @Test
  void listsWithTwoCallsWhateverTheNumberOfAccounts() {
    String ana = user("CONFIRMED", true);
    String beto = ana.replace(SUB, "beto").replace("1766500000", "1766400000");
    replies.put("ListUsers", new Reply(200, "{\"Users\":[%s,%s]}".formatted(ana, beto)));
    replies.put("ListUsersInGroup", new Reply(200, "{\"Users\":[%s]}".formatted(ana)));
    var accounts = provider.listUsers();
    assertThat(accounts).extracting("subject").containsExactly("beto", SUB);
    assertThat(accounts).extracting("role").containsExactly(Role.USER, Role.ADMIN);
    assertThat(calls).hasSize(2);
  }

  @Test
  void deletingSomeoneWhoIsGoneIsSuccess() {
    fails("AdminDeleteUser", "UserNotFoundException");
    provider.deleteUser(SUB);
    assertThat(operations()).containsExactly("AdminDeleteUser");
  }

  @ParameterizedTest
  @CsvSource({
    "UsernameExistsException, USER_ALREADY_EXISTS",
    "CodeDeliveryFailureException, INVITATION_DELIVERY_FAILED",
    "LimitExceededException, INVITATION_DELIVERY_FAILED",
    "UnsupportedUserStateException, INVITATION_NOT_RESENDABLE",
    "NotAuthorizedException, SERVICE_UNAVAILABLE"
  })
  void errorsBecomeOursAndNeverCarryTheEmail(String error, ErrorCode expected) {
    fails("AdminCreateUser", error);
    assertThatThrownBy(() -> provider.createUser("ana@example.com", "Ana", Role.USER))
        .satisfies(e -> assertThat(((MatiasException) e).code()).isEqualTo(expected))
        .satisfies(e -> assertThat(e.getMessage()).doesNotContain("ana@"));
  }

  @Test
  void theUserPoolDecidesWhichProviderIsUsed() {
    var context =
        new ApplicationContextRunner()
            .withUserConfiguration(
                CognitoIdentityProviderAdmin.class, LocalIdentityProviderAdmin.class);
    context.run(c -> assertThat(c).hasSingleBean(LocalIdentityProviderAdmin.class));
    context
        .withPropertyValues("matias.cognito.user-pool-id=" + POOL)
        .run(c -> {
          assertThat(c).hasSingleBean(IdentityProviderAdmin.class);
          assertThat(c).hasSingleBean(CognitoIdentityProviderAdmin.class);
        });
  }

  @Test
  void theInMemoryAccountsRefuseARealIssuer() {
    assertThatThrownBy(() -> new LocalIdentityProviderAdmin("https://issuer.example"))
        .isInstanceOf(IllegalStateException.class);
  }
}
