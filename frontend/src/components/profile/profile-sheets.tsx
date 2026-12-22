// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { useState } from "react";
import { WeightForm } from "@/components/progress/weight-sheet";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { savePeriod, setGoal, type PauseReason, type Period, type PeriodKind } from "@/lib/profile-data";
import { useBusy } from "@/lib/use-busy";
import { shiftDate } from "@/lib/workout-text";

const t = es.profile;
const REASONS = (Object.keys(t.pause.reasons) as PauseReason[]).map((value) => ({ value, label: t.pause.reasons[value] }));

export function GoalSheet({ goalKg, onClose }: { goalKg: number | null; onClose: () => void }) {
  const save = async (kg: number | null) => { await setGoal(await getDb(), kg); onClose(); };
  const [busy, run] = useBusy();
  return (
    <Sheet title={t.goal.title} onClose={onClose}>
      <WeightForm initial={goalKg} label={t.goal.title} submit={es.app.save} onSave={save} />
      {goalKg !== null && <Button variant="danger" busy={busy} onClick={() => void run(() => save(null))}>{t.goal.remove}</Button>}
    </Sheet>
  );
}

/** Descarga y pausa son lo mismo para la persona: dos fechas. Por defecto, una semana desde hoy. */
export function PeriodSheet({ kind, period, today, onClose }: { kind: PeriodKind; period: Period | null; today: string; onClose: () => void }) {
  const [from, setFrom] = useState(period?.startsOn ?? today);
  const [to, setTo] = useState(period?.endsOn ?? shiftDate(today, 6));
  const [reason, setReason] = useState<PauseReason>(period?.reason ?? "TRAVEL");
  const [id] = useState(() => period?.id ?? newId());
  const [busy, run] = useBusy();
  const ok = from !== "" && to >= from;
  const field = "min-h-touch w-full min-w-0 rounded-field bg-surface-2 px-12 text-body font-normal text-text";
  return (
    <Sheet title={kind === "deloadPeriod" ? t.deload.title : t.pause.title} onClose={onClose}>
      <p className="text-text-muted">{kind === "deloadPeriod" ? t.deload.none : t.pause.none}</p>
      <div className="grid grid-cols-2 gap-12">
        <label className="flex min-w-0 flex-col gap-4 text-label text-text-muted">{t.period.from}<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={field} /></label>
        <label className="flex min-w-0 flex-col gap-4 text-label text-text-muted">{t.period.to}<input type="date" value={to} min={from} aria-invalid={!ok || undefined} onChange={(e) => setTo(e.target.value)} className={field} /></label>
      </div>
      {!ok && <p role="alert" className="text-label text-danger">{t.period.invalid}</p>}
      {kind === "pausePeriod" && <Segmented label={t.pause.reason} options={REASONS} value={reason} onChange={setReason} />}
      <Button
        busy={busy} disabled={!ok}
        onClick={() => void run(async () => { await savePeriod(await getDb(), kind, { id, startsOn: from, endsOn: to, ...(kind === "pausePeriod" && { reason }) }); onClose(); })}
      >
        {es.app.save}
      </Button>
    </Sheet>
  );
}

/** Dos pasos: el segundo botón aparece en otro lugar, así dos toques seguidos no borran nada. */
export function EraseSheet({ onClose }: { onClose: () => void }) {
  const [sure, setSure] = useState(false);
  const [busy, run] = useBusy();
  const erase = async () => {
    await (await getDb()).delete();
    sessionStorage.clear();
    // Recarga completa: ninguna pantalla debe quedarse con la base borrada en memoria.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/app");
  };
  return (
    <Sheet title={t.erase.sheetTitle} onClose={onClose}>
      <p>{t.erase.body}</p>
      <div className="flex flex-col gap-8">
        {sure && <Button variant="danger" busy={busy} onClick={() => void run(erase)} className="border border-danger">{t.erase.confirm}</Button>}
        <Button onClick={onClose}>{t.erase.keep}</Button>
        {!sure && <Button variant="danger" onClick={() => setSure(true)}>{t.erase.first}</Button>}
      </div>
    </Sheet>
  );
}
