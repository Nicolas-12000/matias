// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.identity.application;

import com.matias.identity.domain.IdentityUser;
import com.matias.shared.account.PersonalDataPort;
import com.matias.shared.account.PersonalRow;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.springframework.stereotype.Service;

/**
 * Exporta todos los datos de la cuenta (GET /v1/me/export). Cada módulo se lee en paralelo con
 * hilos virtuales: son lecturas independientes y no escriben nada.
 */
@Service
public class AccountExportOrchestrator {

  public record Export(Instant exportedAt, IdentityUser profile, List<PersonalRow> entities) {}

  private final IdentityUsers users;

  private final List<PersonalDataPort> ports;

  private final ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();

  AccountExportOrchestrator(IdentityUsers users, List<PersonalDataPort> ports) {
    this.users = users;
    this.ports = ports;
  }

  public Export execute(String authSubject) {
    IdentityUser profile = users.findOrCreate(authSubject);
    List<CompletableFuture<List<PersonalRow>>> reads =
        ports.stream()
            .map(p -> CompletableFuture.supplyAsync(() -> p.exportFor(profile.id()), executor))
            .toList();
    List<PersonalRow> rows =
        reads.stream().map(CompletableFuture::join).flatMap(List::stream).toList();
    return new Export(Instant.now(), profile, rows);
  }
}
