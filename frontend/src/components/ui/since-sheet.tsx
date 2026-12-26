// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useState } from "react";
import { useBusy } from "@/lib/use-busy";
import { localDate } from "@/lib/workout-text";
import { Button } from "./button";
import { Sheet } from "./sheet";

const t = es.profile.since;
const FIRST_YEAR = 1950;
const select = "min-h-touch w-full min-w-0 rounded-field bg-surface-2 px-12 text-body font-normal text-text";
const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1).padStart(2, "0"), label: new Intl.DateTimeFormat("es-CO", { month: "long" }).format(new Date(2026, i, 1)) }));

/** Solo mes y año (REQ-SETTINGS-3, REQ-ROUTINE-10). Dos listas: `type="month"` no existe en todos los navegadores. */
export function SinceSheet({ title, help, since, onSave, onClose }: { title: string; help: string; since: string | null; onSave: (since: string | null) => Promise<unknown>; onClose: () => void }) {
  const [thisYear, thisMonth] = localDate().split("-") as [string, string];
  const [year, setYear] = useState(since?.slice(0, 4) ?? thisYear);
  const [month, setMonth] = useState(since?.slice(5) ?? thisMonth);
  const [busy, run] = useBusy();
  const ok = `${year}-${month}` <= `${thisYear}-${thisMonth}`;
  const save = (value: string | null) => void run(async () => { await onSave(value); onClose(); });
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="text-text-muted">{help}</p>
      <div className="grid grid-cols-2 gap-12">
        <label className="flex min-w-0 flex-col gap-4 text-label text-text-muted">{t.month}
          <select value={month} onChange={(e) => setMonth(e.target.value)} className={select}>{MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
        </label>
        <label className="flex min-w-0 flex-col gap-4 text-label text-text-muted">{t.year}
          <select value={year} onChange={(e) => setYear(e.target.value)} className={select}>{Array.from({ length: Number(thisYear) - FIRST_YEAR + 1 }, (_, i) => Number(thisYear) - i).map((y) => <option key={y} value={y}>{y}</option>)}</select>
        </label>
      </div>
      {!ok && <p role="alert" className="text-label font-normal text-danger">{t.future}</p>}
      <Button busy={busy} disabled={!ok} onClick={() => save(`${year}-${month}`)}>{es.app.save}</Button>
      {since && <Button variant="danger" busy={busy} onClick={() => save(null)}>{t.remove}</Button>}
    </Sheet>
  );
}
