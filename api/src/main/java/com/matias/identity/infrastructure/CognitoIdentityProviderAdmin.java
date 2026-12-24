// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.api.Role;
import com.matias.identity.application.IdentityProviderAdmin;
import com.matias.identity.domain.AccountStatus;
import com.matias.shared.error.ErrorCode;
import com.matias.shared.error.NotFoundException;
import com.matias.shared.error.RuleViolationException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnExpression;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AttributeType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CodeDeliveryFailureException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeliveryMediumType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.LimitExceededException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.MessageActionType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UnsupportedUserStateException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserStatusType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UsernameExistsException;

/**
 * Cuentas en Cognito (ADR-006, ADR-014). Cognito envía el correo de invitación con su remitente por
 * defecto. El grupo {@code admin} es el rol. Las credenciales son las del rol de la Lambda.
 */
@Component
@ConditionalOnExpression("!'${matias.cognito.user-pool-id:}'.isEmpty()")
class CognitoIdentityProviderAdmin implements IdentityProviderAdmin {

  private static final String ADMIN_GROUP = "admin";

  /** Por debajo del límite de 10 s de la Lambda, contando los reintentos del SDK. */
  private static final Duration TIMEOUT = Duration.ofSeconds(5);

  private static final SecureRandom RANDOM = new SecureRandom();

  /** Sin letras ni números que se confundan al copiarlos a mano. */
  private static final String UPPER = "ABCDEFGHJKMNPQRSTUVWXYZ";

  private static final String LOWER = "abcdefghjkmnpqrstuvwxyz";
  private static final String DIGITS = "23456789";

  private final CognitoIdentityProviderClient cognito;
  private final String pool;

  @Autowired
  CognitoIdentityProviderAdmin(@Value("${matias.cognito.user-pool-id}") String pool) {
    this(
        CognitoIdentityProviderClient.builder()
            // El id del pool empieza por su región: us-east-1_AbC123.
            .region(Region.of(pool.substring(0, Math.max(0, pool.indexOf('_')))))
            .httpClientBuilder(UrlConnectionHttpClient.builder())
            .overrideConfiguration(c -> c.apiCallTimeout(TIMEOUT))
            .build(),
        pool);
  }

  CognitoIdentityProviderAdmin(CognitoIdentityProviderClient cognito, String pool) {
    this.cognito = cognito;
    this.pool = pool;
  }

  /**
   * Como {@code Kfm7-Rtx4-Wpn9-Hbd5}. La que genera Cognito puede traer {@code <} o {@code &}, que
   * un correo en HTML no muestra bien.
   */
  static String temporaryPassword() {
    return IntStream.range(0, 4)
        .mapToObj(i -> pick(UPPER) + pick(LOWER) + pick(LOWER) + pick(DIGITS))
        .collect(Collectors.joining("-"));
  }

  private static String pick(String from) {
    return String.valueOf(from.charAt(RANDOM.nextInt(from.length())));
  }

  @Override
  public ProviderAccount createUser(String email, String displayName, Role role) {
    UserType user =
        call(() ->
            cognito
                .adminCreateUser(r ->
                    r.userPoolId(pool)
                        .username(email)
                        .temporaryPassword(temporaryPassword())
                        .desiredDeliveryMediums(DeliveryMediumType.EMAIL)
                        // Verificado: sin esto no podría recuperar su contraseña.
                        .userAttributes(
                            attribute("email", email),
                            attribute("email_verified", "true"),
                            attribute("name", displayName)))
                .user());
    if (role == Role.ADMIN) {
      setRole(user.username(), role);
    }
    return account(user, role);
  }

  @Override
  public void resendInvitation(String authSubject) {
    ProviderAccount account = findUser(authSubject).orElseThrow(this::unknown);
    if (account.status() != AccountStatus.INVITED) {
      throw notResendable();
    }
    // Con el correo como usuario, reenviar pide el correo y no el `sub`.
    call(() ->
        cognito.adminCreateUser(r ->
            r.userPoolId(pool)
                .username(account.email())
                .temporaryPassword(temporaryPassword())
                .messageAction(MessageActionType.RESEND)
                .desiredDeliveryMediums(DeliveryMediumType.EMAIL)));
  }

  @Override
  public void setEnabled(String authSubject, boolean enabled) {
    if (enabled) {
      call(() -> cognito.adminEnableUser(r -> r.userPoolId(pool).username(authSubject)));
      return;
    }
    call(() -> cognito.adminDisableUser(r -> r.userPoolId(pool).username(authSubject)));
    call(() -> cognito.adminUserGlobalSignOut(r -> r.userPoolId(pool).username(authSubject)));
  }

  @Override
  public void setRole(String authSubject, Role role) {
    if (role == Role.ADMIN) {
      call(() ->
          cognito.adminAddUserToGroup(
              r -> r.userPoolId(pool).username(authSubject).groupName(ADMIN_GROUP)));
    } else {
      call(() ->
          cognito.adminRemoveUserFromGroup(
              r -> r.userPoolId(pool).username(authSubject).groupName(ADMIN_GROUP)));
    }
  }

  @Override
  public Optional<ProviderAccount> findUser(String authSubject) {
    return call(() -> {
      try {
        var user = cognito.adminGetUser(r -> r.userPoolId(pool).username(authSubject));
        boolean admin =
            cognito
                .adminListGroupsForUser(r -> r.userPoolId(pool).username(authSubject))
                .groups()
                .stream()
                .anyMatch(g -> ADMIN_GROUP.equals(g.groupName()));
        return Optional.of(
            account(
                user.userAttributes(),
                admin ? Role.ADMIN : Role.USER,
                user.enabled(),
                user.userStatus(),
                user.userCreateDate()));
      } catch (UserNotFoundException missing) {
        return Optional.empty();
      }
    });
  }

  /** Dos consultas para toda la lista: preguntar el grupo de cada cuenta sería una por persona. */
  @Override
  public List<ProviderAccount> listUsers() {
    return call(() -> {
      Set<String> admins =
          cognito.listUsersInGroup(r -> r.userPoolId(pool).groupName(ADMIN_GROUP)).users().stream()
              .map(UserType::username)
              .collect(Collectors.toSet());
      return cognito.listUsers(r -> r.userPoolId(pool)).users().stream()
          .map(u -> account(u, admins.contains(u.username()) ? Role.ADMIN : Role.USER))
          .sorted(java.util.Comparator.comparing(ProviderAccount::createdAt))
          .toList();
    });
  }

  @Override
  public void deleteUser(String authSubject) {
    call(() -> {
      try {
        return cognito.adminDeleteUser(r -> r.userPoolId(pool).username(authSubject));
      } catch (UserNotFoundException alreadyGone) {
        return null;
      }
    });
  }

  /** Los textos de Cognito pueden traer el correo: al log solo va el tipo de error. */
  private <T> T call(Supplier<T> operation) {
    try {
      return operation.get();
    } catch (UsernameExistsException e) {
      throw new RuleViolationException(ErrorCode.USER_ALREADY_EXISTS, "An account already exists");
    } catch (UserNotFoundException e) {
      throw unknown();
    } catch (UnsupportedUserStateException e) {
      throw notResendable();
    } catch (CodeDeliveryFailureException | LimitExceededException e) {
      throw new RuleViolationException(
          ErrorCode.INVITATION_DELIVERY_FAILED, e.getClass().getSimpleName());
    } catch (SdkException e) {
      throw new RuleViolationException(
          ErrorCode.SERVICE_UNAVAILABLE, "Cognito: " + e.getClass().getSimpleName());
    }
  }

  private NotFoundException unknown() {
    return new NotFoundException(ErrorCode.USER_NOT_FOUND, "Unknown account");
  }

  private static RuleViolationException notResendable() {
    return new RuleViolationException(
        ErrorCode.INVITATION_NOT_RESENDABLE, "The account already signed in");
  }

  private static ProviderAccount account(UserType user, Role role) {
    return account(
        user.attributes(), role, user.enabled(), user.userStatus(), user.userCreateDate());
  }

  private static ProviderAccount account(
      List<AttributeType> attributes,
      Role role,
      Boolean enabled,
      UserStatusType status,
      Instant createdAt) {
    AccountStatus state =
        Boolean.FALSE.equals(enabled)
            ? AccountStatus.DISABLED
            : status == UserStatusType.FORCE_CHANGE_PASSWORD
                ? AccountStatus.INVITED
                : AccountStatus.ACTIVE;
    return new ProviderAccount(
        value(attributes, "sub"),
        value(attributes, "email"),
        value(attributes, "name"),
        role,
        state,
        createdAt);
  }

  private static AttributeType attribute(String name, String value) {
    return AttributeType.builder().name(name).value(value).build();
  }

  private static String value(List<AttributeType> attributes, String name) {
    return attributes.stream()
        .filter(a -> name.equals(a.name()))
        .map(AttributeType::value)
        .findFirst()
        .orElse(null);
  }
}
