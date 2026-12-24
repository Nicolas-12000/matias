// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.QueryTimeoutException;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Las reglas de AGENTS.md §5 viven también en la base: aquí se prueba que la base las impone. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class TrainingBodySchemaTest {

  @Autowired JdbcClient jdbc;

  private UUID session(UUID owner) {
    UUID id = UUID.randomUUID();
    jdbc.sql(
            "INSERT INTO training_sessions (id, owner_id, local_date, started_at)"
                + " VALUES (:id, :o, current_date, now())")
        .param("id", id)
        .param("o", owner)
        .update();
    return id;
  }

  private void setEntry(
      UUID owner,
      UUID session,
      UUID exercise,
      int number,
      String side,
      Integer reps,
      Integer seconds) {
    jdbc.sql(
            "INSERT INTO training_set_entries (id, owner_id, session_id, exercise_id, set_number,"
                + " side, weight, weight_kg, reps, duration_seconds, performed_at)"
                + " VALUES (:id, :o, :s, :e, :n, :side, 80, 80, :reps, :sec, now())")
        .param("id", UUID.randomUUID())
        .param("o", owner)
        .param("s", session)
        .param("e", exercise)
        .param("n", number)
        .param("side", side)
        .param("reps", reps)
        .param("sec", seconds)
        .update();
  }

  @Test
  void setEntryNeedsExactlyOneOfRepsOrSeconds() {
    UUID owner = UUID.randomUUID();
    UUID s = session(owner);
    assertThatCode(() -> setEntry(owner, s, UUID.randomUUID(), 1, null, 10, null))
        .doesNotThrowAnyException();
    assertThatCode(() -> setEntry(owner, s, UUID.randomUUID(), 1, null, null, 45))
        .doesNotThrowAnyException();
    assertThatThrownBy(() -> setEntry(owner, s, UUID.randomUUID(), 1, null, 10, 45))
        .isInstanceOf(DataIntegrityViolationException.class);
    assertThatThrownBy(() -> setEntry(owner, s, UUID.randomUUID(), 1, null, null, null))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void sameSetCannotBeStoredTwiceButSidesAreDifferentSets() {
    UUID owner = UUID.randomUUID();
    UUID s = session(owner);
    UUID exercise = UUID.randomUUID();
    setEntry(owner, s, exercise, 1, null, 10, null);
    assertThatThrownBy(() -> setEntry(owner, s, exercise, 1, null, 12, null))
        .isInstanceOf(DataIntegrityViolationException.class);
    setEntry(owner, s, exercise, 2, "LEFT", 10, null);
    setEntry(owner, s, exercise, 2, "RIGHT", 9, null);
    assertThatThrownBy(() -> setEntry(owner, s, exercise, 2, "LEFT", 8, null))
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void oneBodyWeightPerDayAndOneOpenPhase() {
    UUID owner = UUID.randomUUID();
    String day =
        "INSERT INTO body_entries (id, owner_id, local_date, weight_kg) VALUES (:id, :o, '2026-12-01', 75)";
    jdbc.sql(day).param("id", UUID.randomUUID()).param("o", owner).update();
    assertThatThrownBy(
            () -> jdbc.sql(day).param("id", UUID.randomUUID()).param("o", owner).update())
        .isInstanceOf(DataIntegrityViolationException.class);

    String phase =
        "INSERT INTO body_phases (id, owner_id, phase, started_on) VALUES (:id, :o, 'CUT', '2026-12-01')";
    jdbc.sql(phase).param("id", UUID.randomUUID()).param("o", owner).update();
    assertThatThrownBy(
            () -> jdbc.sql(phase).param("id", UUID.randomUUID()).param("o", owner).update())
        .isInstanceOf(DataIntegrityViolationException.class);
  }

  @Test
  void aSlowQueryIsCutBeforeItPilesUp() {
    assertThatThrownBy(() -> jdbc.sql("SELECT pg_sleep(20)").query().listOfRows())
        .isInstanceOfAny(QueryTimeoutException.class, DataAccessResourceFailureException.class);
  }
}
