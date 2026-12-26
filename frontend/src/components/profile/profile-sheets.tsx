// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { FAST_LOSS_WEEKLY_PERCENT, GENERAL_WEEKLY_KG, SEX_WEEKLY_KG, weeklyAim, type PacePreferences } from "@matias/engine";
import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { useState } from "react";
import { WeightForm } from "@/components/progress/weight-sheet";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { endPeriod, savePeriod, setGoal, type PauseReason, type Period, type PeriodKind } from "@/lib/profile-data";
import { setWeeklyPace } from "@/lib/training-level";
import { useBusy } from "@/lib/use-busy";
import { shiftDate } from "@/lib/workout-text";
import { DeloadPlan } from "./deload-plan";

const t = es.profile;
const REASONS = (Object.keys(t.pause.reasons) as PauseReason[]).map((value) => ({ value, label: t.pause.reasons[value] }));

type Choice<T extends string> = { value: T; label: string; help?: string };
/** Elegir una opción la guarda y cierra. */
export function ChoiceSheet<T extends string>({ title, help, options, value, onChoose, onClose }: { title: string; help?: string; options: ReadonlyArray<Choice<T>>; value: T; onChoose: (value: T) => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      {help && <p className="text-text-muted">{help}</p>}
      <ul className="flex flex-col">
        {options.map((o) => (
          <li key={o.value} className="border-t border-border">
            <button type="button" aria-pressed={o.value === value} onClick={() => { onChoose(o.value); onClose(); }} className="flex min-h-64 w-full items-center justify-between gap-16 py-12 text-left">
              <span className="flex min-w-0 flex-col">{o.label}{o.help && <span className="text-label font-normal text-text-muted">{o.help}</span>}</span>
              {o.value === value && <Check size={20} weight="bold" aria-hidden className="shrink-0 text-accent" />}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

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

const PACE_FIELDS = ["cut", "maintain", "from", "to"] as const;
type PaceField = (typeof PACE_FIELDS)[number];
const MIN_WEEKLY_KG = 0.05;
const MAX_WEEKLY_KG = 2;
const show = (kg: number | null | undefined) => (kg === null || kg === undefined ? "" : formatNumber(kg));

/** Los valores por defecto llenan los campos y cada quien los cambia (REQ-WEIGH-10). */
export function PaceSheet({ pace, weightKg, onClose }: { pace: PacePreferences; weightKg: number | null; onClose: () => void }) {
  const filled = (from: PacePreferences): Record<PaceField, string> => { const { cut, maintain, bulk } = weeklyAim({ ...from, level: "INTERMEDIATE" }); return { cut: show(cut), maintain: show(maintain), from: show(bulk?.from), to: show(bulk?.to) }; };
  const { sex } = pace;
  const [text, setText] = useState(() => filled(pace));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const save = () => {
    const kg = (field: PaceField) => (text[field].trim() === "" ? null : (parseNumber(text[field]) ?? NaN));
    const [cut, maintain, from, to] = [kg("cut"), kg("maintain"), kg("from"), kg("to")];
    if ([cut, maintain, from, to].some((v) => v !== null && !(v >= MIN_WEEKLY_KG && v <= MAX_WEEKLY_KG))) return setProblem(t.pace.invalid);
    const max = weightKg === null ? null : Math.floor(weightKg * FAST_LOSS_WEEKLY_PERCENT) / 100;
    if (cut !== null && max !== null && cut > max) return setProblem(interpolate(t.pace.tooFast, { max: formatNumber(max) }));
    if ((from === null) !== (to === null) || (from !== null && to !== null && from > to)) return setProblem(t.pace.bulkInvalid);
    // Lo que quedó igual a lo sugerido no se guarda como propio: así el nivel avanzado sigue contando.
    const suggested = sex ? SEX_WEEKLY_KG[sex] : GENERAL_WEEKLY_KG;
    const same = from === (suggested.bulk?.from ?? null) && to === (suggested.bulk?.to ?? null);
    const own = { cut: cut === suggested.cut ? null : cut, maintain: maintain === suggested.maintain ? null : maintain, bulk: same || from === null || to === null ? null : { from, to } };
    void run(async () => { await setWeeklyPace(await getDb(), own); onClose(); });
  };
  return (
    <Sheet title={t.pace.title} onClose={onClose}>
      <form noValidate className="flex flex-col gap-16" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <p className="text-label font-normal text-text-muted">{t.pace.how}</p>
        <div className="grid grid-cols-2 gap-12">
          {PACE_FIELDS.map((field) => (
            <label key={field} className="flex min-w-0 flex-col justify-end gap-4 text-label text-text-muted">
              {t.pace.fields[field]}
              <span className="flex min-h-touch items-center gap-8 rounded-field bg-surface-2 px-12 has-focus-visible:outline-2 has-focus-visible:outline-focus-ring">
                <input inputMode="decimal" autoComplete="off" value={text[field]} onChange={(e) => { setText({ ...text, [field]: e.target.value }); setProblem(null); }} className="w-full min-w-0 bg-transparent text-body font-normal text-text outline-none" />
                <span className="shrink-0 text-caption">{es.app.units.KG}</span>
              </span>
            </label>
          ))}
        </div>
        <p className="text-label font-normal text-text-muted">{t.pace.blank}</p>
        {problem && <p role="alert" className="text-label font-normal text-danger">{problem}</p>}
        <Button type="submit" busy={busy}>{es.app.save}</Button>
      </form>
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
      {kind === "deloadPeriod" && (
        <section aria-labelledby="deload-plan" className="flex flex-col gap-12">
          <div className="flex flex-col gap-4">
            <h3 id="deload-plan" className="font-medium">{t.deload.plan}</h3>
            <p className="text-label font-normal text-text-muted">{t.deload.planHelp}</p>
          </div>
          <DeloadPlan today={today} />
        </section>
      )}
      {kind === "pausePeriod" && <Segmented label={t.pause.reason} options={REASONS} value={reason} onChange={setReason} />}
      <Button
        busy={busy} disabled={!ok}
        onClick={() => void run(async () => { await savePeriod(await getDb(), kind, { id, startsOn: from, endsOn: to, ...(kind === "pausePeriod" && { reason }) }); onClose(); })}
      >
        {es.app.save}
      </Button>
      {period && <Button variant="danger" busy={busy} onClick={() => void run(async () => { await endPeriod(await getDb(), kind, period, today); onClose(); })}>{kind === "deloadPeriod" ? t.deload.end : t.pause.end}</Button>}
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
