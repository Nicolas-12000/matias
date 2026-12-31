// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { canReopen } from "@matias/engine";
import { es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import { correctSet, moveSession, newId, removeSet, reopenSession } from "@matias/local-db";
import { useRouter } from "next/navigation";
import { useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadField } from "@/components/today/load-field";
import { NumberStepper } from "@/components/ui/number-stepper";
import { Sheet } from "@/components/ui/sheet";
import { AthleteDb, getDb, useLive } from "@/lib/db";
import { loadText } from "@/lib/load-text";
import { loadSession, type SessionDetail, type SetRow } from "@/lib/progress-data";
import { useBusy } from "@/lib/use-busy";
import { formatDate, localDate } from "@/lib/workout-text";

const t = es.progress.history;
const amountOf = (set: SetRow) => set.reps ?? set.durationSeconds ?? 0;
const now = () => new Date().toISOString();

async function loadDetail(db: Awaited<ReturnType<typeof getDb>>, id: string) {
  const detail = await loadSession(db, id);
  if (!detail) return null;
  const { session, groups } = detail;
  const later = await db.table<{ startedAt: string }>("workoutSession").filter((s) => s.startedAt > session.startedAt).count();
  const lastSetAt = groups.flatMap((g) => g.sets).reduce<string | null>((last, s) => (last === null || s.performedAt > last ? s.performedAt : last), null);
  return { ...detail, reopenable: canReopen({ status: session.status, finishedAt: session.finishedAt ?? null, lastSetAt }, now(), later > 0) };
}

/** Un entreno pasado: se puede corregir o quitar cualquier serie (AGENTS.md §2, regla 4 del ciclo). */
export function SessionSheet({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const detail = useLive((db) => loadDetail(db, id), [id]);
  // Quien entrena a otra persona ve sus series, pero no las corrige.
  const athlete = useContext(AthleteDb) !== null;
  const [editing, setEditing] = useState<{ set: SetRow; group: SessionDetail["groups"][number] } | null>(null);
  const [busy, run] = useBusy();
  const router = useRouter();
  if (editing) return <CorrectSet key={editing.set.id} {...editing} onClose={() => setEditing(null)} />;
  return (
    <Sheet title={title} onClose={onClose}>
      {detail && (
        <>
          {athlete || detail.session.status === "IN_PROGRESS" ? <p className="-mt-12 text-label text-text-muted">{formatDate(detail.session.localDate, "long")}</p> : <WorkoutDate key={detail.session.localDate} id={id} date={detail.session.localDate} />}
          {detail.groups.map((group) => (
            <section key={group.exerciseId} className="flex flex-col gap-8">
              <h3 className="font-medium">{group.name}</h3>
              {group.bodyWeightKg !== null && <p className="-mt-4 text-label font-normal text-text-muted">{interpolate(t.bodyWeight, { kg: formatNumber(Math.round(group.bodyWeightKg * 10) / 10) })}</p>}
              <ul className="flex flex-wrap gap-8">
                {group.sets.map((set) => (
                  <li key={set.id}>
                    <button
                      type="button" disabled={athlete} onClick={() => setEditing({ set, group })} aria-label={`${interpolate(athlete ? t.setOf : t.correct, { n: set.setNumber, name: group.name })}: ${loadText(group.loadKind, set.weight, set.unit)} × ${amountOf(set)}`}
                      className="min-h-touch rounded-card border border-border px-12 text-label active:bg-surface-2"
                    >
                      {set.side && <span className="text-text-muted">{es.app.sides[set.side]} </span>}{loadText(group.loadKind, set.weight, set.unit)} × {amountOf(set)}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {!athlete && <p className="text-label font-normal text-text-muted">{t.recalculates}</p>}
          {!athlete && detail.reopenable && (
            <Button variant="secondary" busy={busy} onClick={() => { const opId = newId(); void run(async () => { if (await reopenSession(await getDb(), id, now(), opId)) router.push("/app"); }); }}>{t.reopen}</Button>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Quien registra el miércoles lo del lunes lo dice aquí (REQ-SESSION-8). */
function WorkoutDate({ id, date }: { id: string; date: string }) {
  const [value, setValue] = useState(date);
  const [wrong, setWrong] = useState(false);
  const [busy, run] = useBusy();
  const move = () => void run(async () => { setWrong(!(await moveSession(await getDb(), id, value, localDate(), now(), newId))); });
  return (
    <form noValidate className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); move(); }}>
      <label className="flex flex-col gap-4 text-label text-text-muted">
        {t.date}
        <input type="date" value={value} max={localDate()} aria-invalid={wrong || undefined} onChange={(e) => { setValue(e.target.value); setWrong(false); }} className="min-h-touch rounded-field bg-surface-2 px-12 text-body font-normal text-text" />
      </label>
      {wrong ? <p role="alert" className="text-label text-danger">{t.invalidDate}</p> : <p className="text-label font-normal text-text-muted">{t.dateHelp}</p>}
      {value !== date && <Button type="submit" variant="secondary" busy={busy}>{es.app.save}</Button>}
    </form>
  );
}

function CorrectSet({ set, group, onClose }: { set: SetRow; group: SessionDetail["groups"][number]; onClose: () => void }) {
  const [weightText, setWeight] = useState(formatNumber(set.weight));
  const [amountText, setAmount] = useState(String(amountOf(set)));
  const [checked, setChecked] = useState(false);
  const [busy, run] = useBusy();
  const weight = parseNumber(weightText);
  const amount = parseNumber(amountText);
  const weightOk = weight !== null && weight <= 1000;
  const amountOk = amount !== null && Number.isInteger(amount) && amount <= 200;
  const weightStep = set.unit === "KG" ? 2.5 : 5;
  const amountStep = group.measure === "REPS" ? 1 : 5;
  const step = (by: number, max: number) => (value: number, direction: 1 | -1) => Math.min(max, Math.max(0, value + direction * by));
  return (
    <Sheet title={`${group.name}, ${interpolate(t.correctTitle, { n: set.setNumber }).toLowerCase()}`} onClose={onClose}>
      <form
        noValidate className="flex flex-col gap-24"
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
          if (!weightOk || !amountOk) return;
          const opId = newId();
          void run(async () => { await correctSet(await getDb(), set.id, { weight, amount }, now(), opId); onClose(); });
        }}
      >
        <LoadField kind={group.loadKind} unit={set.unit} bodyWeightKg={group.lastBodyWeightKg} text={weightText} onText={setWeight} onStep={step(weightStep, 1000)} error={checked && !weightOk ? es.today.sheet.invalidWeight : null} />
        <NumberStepper label={es.app.amount[group.measure]} text={amountText} onText={setAmount} onStep={step(amountStep, 200)} error={checked && !amountOk ? es.today.sheet.invalidAmount : null} />
        <div className="flex flex-col gap-4">
          <Button type="submit" busy={busy}>{t.save}</Button>
          <Button variant="danger" busy={busy} onClick={() => { const opId = newId(); void run(async () => { await removeSet(await getDb(), set.id, now(), opId); onClose(); }); }}>{t.remove}</Button>
        </div>
      </form>
    </Sheet>
  );
}
