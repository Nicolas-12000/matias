// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.notifications.infrastructure;

import com.matias.identity.api.CurrentUserProvider;
import com.matias.notifications.application.DeleteSubscription;
import com.matias.notifications.application.RegisterSubscription;
import com.matias.notifications.application.SavePreferences;
import com.matias.notifications.domain.NotificationPreferences;
import com.matias.shared.idempotency.IdempotentResponses;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1/notifications")
class NotificationsController {

  record PreferencesRequest(
      @NotBlank @Size(max = 5) String localTime,
      @NotBlank @Size(max = 64) String timeZone,
      @NotNull Boolean enabled) {}

  record SubscriptionRequest(
      @NotBlank /* La llave de un índice en DSQL llega a 1 KiB, junto con el dueño. */
          @Size(max = 1000)
          String endpoint,
      @NotBlank @Size(max = 256) String p256dh,
      @NotBlank @Size(max = 256) String auth) {}

  private final SavePreferences savePreferences;

  private final RegisterSubscription registerSubscription;

  private final DeleteSubscription deleteSubscription;

  private final CurrentUserProvider currentUser;

  private final IdempotentResponses idempotent;

  NotificationsController(
      SavePreferences savePreferences,
      RegisterSubscription registerSubscription,
      DeleteSubscription deleteSubscription,
      CurrentUserProvider currentUser,
      IdempotentResponses idempotent) {
    this.savePreferences = savePreferences;
    this.registerSubscription = registerSubscription;
    this.deleteSubscription = deleteSubscription;
    this.currentUser = currentUser;
    this.idempotent = idempotent;
  }

  @PutMapping("/preferences")
  ResponseEntity<Void> preferences(@RequestBody @Valid PreferencesRequest request) {
    savePreferences.execute(
        currentUser.current().id(),
        NotificationPreferences.of(request.localTime(), request.timeZone(), request.enabled()));
    return ResponseEntity.noContent().build();
  }

  @PostMapping("/subscriptions")
  ResponseEntity<String> subscribe(
      @RequestHeader(name = "Idempotency-Key", required = false) String key,
      @RequestBody @Valid SubscriptionRequest request) {
    UUID owner = currentUser.current().id();
    return idempotent.run(
        owner,
        key,
        request,
        201,
        () ->
            Map.of(
                "id",
                registerSubscription.execute(
                    owner, request.endpoint(), request.p256dh(), request.auth())));
  }

  @DeleteMapping("/subscriptions/{id}")
  ResponseEntity<Void> unsubscribe(@PathVariable UUID id) {
    deleteSubscription.execute(currentUser.current().id(), id);
    return ResponseEntity.noContent().build();
  }
}
