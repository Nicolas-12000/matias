// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.infrastructure;

import com.matias.identity.application.IdentityUserRepository;
import com.matias.identity.domain.IdentityUser;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcIdentityUserRepository implements IdentityUserRepository {

  private static final String FIND_BY_SUBJECT =
      """
      SELECT id, auth_subject, display_name, time_zone, consent_version, consent_at, birth_date
      FROM identity_users
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private static final String INSERT_IF_ABSENT =
      """
      INSERT INTO identity_users (id, auth_subject) VALUES (:id, :subject)
      ON CONFLICT (auth_subject) DO NOTHING
      """;

  private static final String MARK_DELETED =
      """
      UPDATE identity_users
      SET deleted_at = now(), display_name = NULL, consent_version = NULL, consent_at = NULL,
          birth_year = NULL, birth_date = NULL
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private static final String ACCEPT_CONSENT =
      """
      UPDATE identity_users
      SET consent_version = :version,
          consent_at = CASE WHEN consent_version = :version THEN consent_at ELSE now() END
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private static final String IS_DISABLED =
      "SELECT count(*) FROM identity_users WHERE auth_subject = :subject AND disabled_at IS NOT NULL AND deleted_at IS NULL";

  private static final String SET_DISABLED =
      """
      UPDATE identity_users SET disabled_at = CASE WHEN :disabled THEN COALESCE(disabled_at, now()) END
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private static final String UPDATE_PROFILE =
      """
      UPDATE identity_users
      SET display_name = COALESCE(:displayName, display_name), time_zone = COALESCE(:timeZone, time_zone)
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private static final String SET_BIRTH_DATE =
      """
      UPDATE identity_users SET birth_date = CAST(:date AS date)
      WHERE auth_subject = :subject AND deleted_at IS NULL
      """;

  private final JdbcClient jdbc;

  JdbcIdentityUserRepository(JdbcClient jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public boolean isDisabled(String authSubject) {
    return jdbc.sql(IS_DISABLED).param("subject", authSubject).query(Long.class).single() > 0;
  }

  @Override
  public void setDisabled(String authSubject, boolean disabled) {
    jdbc.sql(SET_DISABLED).param("subject", authSubject).param("disabled", disabled).update();
  }

  @Override
  public void updateProfile(String authSubject, String displayName, String timeZone) {
    jdbc.sql(UPDATE_PROFILE)
        .param("subject", authSubject)
        .param("displayName", displayName)
        .param("timeZone", timeZone)
        .update();
  }

  @Override
  public void setBirthDate(String authSubject, LocalDate date) {
    jdbc.sql(SET_BIRTH_DATE).param("subject", authSubject).param("date", date).update();
  }

  @Override
  public void acceptConsent(String authSubject, String version) {
    jdbc.sql(ACCEPT_CONSENT).param("subject", authSubject).param("version", version).update();
  }

  @Override
  public Optional<IdentityUser> findByAuthSubject(String authSubject) {
    return jdbc.sql(FIND_BY_SUBJECT)
        .param("subject", authSubject)
        .query((rs, row) -> {
          OffsetDateTime consentAt = rs.getObject("consent_at", OffsetDateTime.class);
          return new IdentityUser(
              rs.getObject("id", UUID.class),
              rs.getString("auth_subject"),
              rs.getString("display_name"),
              rs.getString("time_zone"),
              rs.getString("consent_version"),
              consentAt == null ? null : consentAt.toInstant(),
              rs.getObject("birth_date", LocalDate.class));
        })
        .optional();
  }

  @Override
  public void insertIfAbsent(UUID id, String authSubject) {
    jdbc.sql(INSERT_IF_ABSENT).param("id", id).param("subject", authSubject).update();
  }

  @Override
  public void markDeleted(String authSubject) {
    jdbc.sql(MARK_DELETED).param("subject", authSubject).update();
  }
}
