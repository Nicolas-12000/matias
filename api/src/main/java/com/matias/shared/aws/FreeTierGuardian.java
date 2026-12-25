// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

package com.matias.shared.aws;

import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import java.util.function.Supplier;

/**
 * Revisa cada hora cuánto se ha usado de cada capa gratis (AGENTS.md §10.5): al 50 % avisa una vez
 * al mes y al 80 % apaga la API. La vuelve a prender sola cuando el uso baja, que es al empezar el
 * mes, y solo si la apagó él.
 */
final class FreeTierGuardian {

  /** Uso del mes contra lo que AWS regala. {@code cuts}: pasarse cuesta dinero. */
  record Tier(String name, double free, boolean cuts, Supplier<Double> used) {}

  /** El interruptor de la API y la memoria del guardián entre una hora y la siguiente. */
  interface Switch {
    boolean isOff();

    void off(String reason);

    void on();

    Map<String, String> notes();

    void note(String key, String value);
  }

  static final String QUOTA = "quota";
  static final String OFF_BY = "matias:off-by";

  private static final double WARN = 0.5;
  private static final double CUT = 0.8;

  private final List<Tier> tiers;
  private final Switch api;
  private final Consumer<String> owner;

  FreeTierGuardian(List<Tier> tiers, Switch api, Consumer<String> owner) {
    this.tiers = tiers;
    this.api = api;
    this.owner = owner;
  }

  void check(Instant now) {
    String month = YearMonth.from(now.atOffset(ZoneOffset.UTC)).toString();
    Map<String, String> notes = api.notes();
    boolean over = false;
    boolean blind = false;
    for (Tier tier : tiers) {
      double share;
      try {
        share = tier.used().get() / tier.free();
      } catch (RuntimeException ex) {
        blind = true;
        tell(notes, month, tier.name(), "unreadable", "no se pudo medir");
        continue;
      }
      if (share >= CUT && tier.cuts()) {
        over = true;
        if (!api.isOff()) {
          api.off(QUOTA);
          owner.accept(
              "%s: %.0f %% de la capa gratis. La API quedó apagada."
                  .formatted(tier.name(), share * 100));
        }
      } else if (share >= WARN) {
        tell(notes, month, tier.name(), "half", "%.0f %% de la capa gratis".formatted(share * 100));
      }
    }
    // Sin poder medir todo no se prende: podría seguir pasada.
    if (!over && !blind && api.isOff() && QUOTA.equals(notes.get(OFF_BY))) {
      api.on();
      owner.accept("Mes nuevo: la API volvió a encenderse.");
    }
  }

  /** Un solo correo por recurso, motivo y mes. */
  private void tell(
      Map<String, String> notes, String month, String tier, String kind, String text) {
    String key = "matias:told:" + tier + ":" + kind;
    if (month.equals(notes.get(key))) {
      return;
    }
    owner.accept(tier + ": " + text + ".");
    api.note(key, month);
  }
}
