// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.matias.identity.domain.IdentityUser;
import com.matias.shared.error.RuleViolationException;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class IdentityUsersTest {

  /** Repositorio en memoria que además cuenta las lecturas por sub. */
  private static final class Fake implements IdentityUserRepository {
    final Map<String, UUID> rows = new HashMap<>();
    int finds;
    final Map<String, String> consents = new HashMap<>();
    final java.util.Set<String> disabled = new java.util.HashSet<>();
    int disabledReads;

    @Override
    public boolean isDisabled(String sub) {
      disabledReads++;
      return disabled.contains(sub);
    }

    @Override
    public void setDisabled(String sub, boolean value) {
      if (value) {
        disabled.add(sub);
      } else {
        disabled.remove(sub);
      }
    }

    @Override
    public void setBirthDate(String sub, java.time.LocalDate date) {}

    @Override
    public void updateProfile(String sub, String displayName, String timeZone) {}

    @Override
    public Optional<IdentityUser> findByAuthSubject(String sub) {
      finds++;
      return Optional.ofNullable(rows.get(sub))
          .map(id ->
              new IdentityUser(id, sub, null, "America/Bogota", consents.get(sub), null, null));
    }

    @Override
    public void insertIfAbsent(UUID id, String sub) {
      rows.putIfAbsent(sub, id);
    }

    @Override
    public void markDeleted(String sub) {
      rows.remove(sub);
    }

    @Override
    public void acceptConsent(String sub, String version) {
      consents.put(sub, version);
    }
  }

  @Test
  void knownUserIsServedFromMemoryAfterTheFirstRequest() {
    var repo = new Fake();
    var users = new IdentityUsers(repo);
    UUID first = users.idFor("u");
    int readsAfterFirst = repo.finds;

    assertThat(users.idFor("u")).isEqualTo(first);
    assertThat(repo.finds).isEqualTo(readsAfterFirst);
  }

  @Test
  void consentIsCheckedOnceAndThenServedFromMemory() {
    var repo = new Fake();
    var users = new IdentityUsers(repo, "v2");
    users.idFor("a");
    users.acceptConsent("a", "v2");
    int before = repo.finds;

    users.requireConsent("a");
    users.requireConsent("a");

    assertThat(repo.finds).isEqualTo(before);
  }

  @Test
  void withoutTheRequiredVersionTheRequestIsRefused() {
    var repo = new Fake();
    var users = new IdentityUsers(repo, "v2");
    repo.consents.put("old", "v1");
    repo.rows.put("old", UUID.randomUUID());

    assertThatThrownBy(() -> users.requireConsent("old"))
        .isInstanceOf(RuleViolationException.class);
    assertThatThrownBy(() -> users.acceptConsent("old", "v1"))
        .isInstanceOf(RuleViolationException.class);
  }

  @Test
  void anEmptyRequiredVersionTurnsTheCheckOff() {
    var users = new IdentityUsers(new Fake());

    users.requireConsent("anyone");
  }

  @Test
  void aDisabledAccountIsRefusedAndTheAnswerIsCachedBetweenChecks() {
    var repo = new Fake();
    var users = new IdentityUsers(repo);
    users.requireActive("u");
    users.requireActive("u");
    assertThat(repo.disabledReads).isEqualTo(1);

    users.setDisabled("u", true);
    org.assertj.core.api.Assertions.assertThatThrownBy(() -> users.requireActive("u"))
        .hasMessageContaining("disabled");
    users.setDisabled("u", false);
    users.requireActive("u");
  }
}
