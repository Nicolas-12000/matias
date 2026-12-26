// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { es, interpolate, parseNumber } from "@matias/i18n";
import Link from "next/link";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Matias } from "@/components/ui/matias";
import { panelClass } from "@/components/ui/panel";
import { MAX_KG, MIN_KG } from "@/components/progress/weight-sheet";
import { getDb, write } from "@/lib/db";
import starters from "@/data/starter-routines.json";
import { createFromStarter, createRoutine, type Starter } from "@/lib/routine-data";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { localDate } from "@/lib/workout-text";
import { newId } from "@matias/local-db";

const t = es.routines;
/** Repartos con descanso entre medio: un punto de partida, cada día se cambia con un toque. */
const PRESETS = [[1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 5, 6], [1, 2, 3, 4, 5, 6]];
const WEEK = 7;
const PRESET_OPTIONS = PRESETS.map((days) => ({ value: String(days.length), label: interpolate(t.setup.preset, { n: days.length }) }));

/** Primera vez: solo los días. Todo lo demás tiene un valor que sirve y se cambia después. */
export function RoutineSetup({ onDone }: { onDone?: () => void } = {}) {
  // Desde «Mis rutinas» ya hay una: no se repiten la bienvenida ni el peso.
  const another = onDone !== undefined;
  const [days, setDays] = useState<ReadonlySet<number>>(new Set(PRESETS[0]));
  const [name, setName] = useState<string>(t.setup.defaultName);
  const [weight, setWeight] = useState("");
  const [badWeight, setBadWeight] = useState(false);
  const [missing, setMissing] = useState(false);
  const [openWorkout, setOpenWorkout] = useState(false);
  const [busy, run] = useBusy();
  const { account } = useSyncState();
  const id = useId();
  const choose = (next: ReadonlySet<number>) => { setDays(next); setMissing(false); };
  const toggle = (day: number) => {
    const next = new Set(days);
    if (!next.delete(day)) next.add(day);
    choose(next);
  };
  const create = (starter?: Starter) => {
    if (!starter && days.size === 0) { setMissing(true); return; }
    const kg = parseNumber(weight);
    if (weight.trim() && (kg === null || kg < MIN_KG || kg > MAX_KG)) { setBadWeight(true); return; }
    void run(async () => {
      if (kg !== null) await write("bodyWeightEntry", newId(), { localDate: localDate(), weightKg: Math.round(kg * 10) / 10 });
      const db = await getDb();
      const created = await (starter ? createFromStarter(db, starter, { another }) : createRoutine(db, name.trim() || t.setup.defaultName, days, { another }));
      if (another && !created) setOpenWorkout(true);
      else onDone?.();
    });
  };
  return (
    <form
      className="mx-auto grid w-full max-w-[1120px] flex-1 content-start items-center gap-x-64 gap-y-32 expanded:content-center expanded:grid-cols-2"
      onSubmit={(e) => { e.preventDefault(); if (!busy) create(); }}
    >
      <header className="flex flex-col gap-12 expanded:self-end">
        {another ? <Button variant="ghost" className="-ml-16 self-start" onClick={onDone}>{t.mine.cancel}</Button> : <Matias size={96} className="mb-12 hidden expanded:block" />}
        <h1 className="text-title-1 expanded:text-display">{t.setup.title}</h1>
        {!another && <p className="max-w-[48ch] text-text-muted">{es.today.noRoutine.body}</p>}
        {!another && account && <Link href="/app/routines/community" className="inline-flex min-h-touch items-center self-start text-label text-accent underline underline-offset-4">{t.setup.community}</Link>}
        <div role="group" aria-labelledby={`${id}-starters`} className="mt-12 flex flex-col gap-12">
          <p id={`${id}-starters`} className="max-w-[48ch] text-text-muted">{t.setup.starters}</p>
          <div className="flex flex-wrap gap-8">
            {starters.map((starter) => (
              <Button key={starter.name} variant="secondary" busy={busy} onClick={() => create(starter)}>
                {starter.name}<span className="font-normal text-text-muted">{interpolate(t.setup.starterDays, { n: starter.days.filter((d) => d.title).length })}</span>
              </Button>
            ))}
          </div>
        </div>
      </header>

      <fieldset className={`${panelClass} flex min-w-0 flex-col gap-16 expanded:row-span-2`} aria-describedby={missing ? `${id}-error` : undefined}>
        <legend className="sr-only">{t.setup.days}</legend>
        <div className="flex flex-wrap items-baseline justify-between gap-x-16 gap-y-4">
          <p aria-hidden className="font-serif text-title-2">{t.setup.days}</p>
          <p aria-live="polite" className="text-label font-normal text-text-muted">{interpolate(t.setup.split, { days: days.size, rest: WEEK - days.size })}</p>
        </div>
        <Segmented compact label={t.setup.presets} options={PRESET_OPTIONS} value={String(days.size)} onChange={(n) => choose(new Set(PRESETS.find((preset) => preset.length === Number(n))))} />
        <div className="flex gap-4 expanded:flex-col expanded:gap-0">
          {es.app.days.map((label, i) => {
            const on = days.has(i + 1);
            return (
              <button
                key={label} type="button" aria-pressed={on} aria-label={label} onClick={() => toggle(i + 1)}
                className={`flex h-[72px] min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-card border transition-colors duration-[120ms] expanded:h-auto expanded:min-h-[56px] expanded:flex-none expanded:flex-row expanded:gap-16 expanded:rounded-none expanded:border-0 expanded:border-t expanded:border-border expanded:px-4 expanded:hover:bg-surface-2 ${on ? "border-accent" : "border-border text-text-muted"}`}
              >
                <span aria-hidden className="expanded:hidden">{es.app.daysShort[i]}</span>
                <span className="hidden expanded:block">{label}</span>
                <span className="ml-auto hidden text-label font-normal text-text-muted expanded:block">{on ? t.workout : t.rest}</span>
                <span aria-hidden className={`flex size-24 items-center justify-center rounded-full border transition-colors duration-[120ms] ${on ? "border-accent bg-accent text-accent-contrast" : "border-border"}`}>{on && <Check size={14} weight="bold" />}</span>
              </button>
            );
          })}
        </div>
        {missing && <p id={`${id}-error`} role="alert" className="text-label text-danger">{t.setup.needDay}</p>}
      </fieldset>

      <div className="flex flex-col gap-24 expanded:max-w-[440px] expanded:self-start">
        <div className="flex flex-col gap-4">
          <label htmlFor={id} className="text-label text-text-muted">{t.setup.name}</label>
          <input id={id} value={name} maxLength={200} autoComplete="off" onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field border border-border bg-surface px-12" />
        </div>
        {!another && (
          <div className="flex flex-col gap-4">
            <label htmlFor={`${id}-weight`} className="text-label text-text-muted">{t.setup.weight}</label>
            <input id={`${id}-weight`} value={weight} inputMode="decimal" maxLength={6} autoComplete="off" aria-invalid={badWeight || undefined} aria-describedby={`${id}-weight-help`} onChange={(e) => { setWeight(e.target.value); setBadWeight(false); }} className="min-h-touch rounded-field border border-border bg-surface px-12" />
            <p id={`${id}-weight-help`} role={badWeight ? "alert" : undefined} className={`text-label font-normal ${badWeight ? "text-danger" : "text-text-muted"}`}>{badWeight ? es.progress.body.invalid : t.setup.weightHelp}</p>
          </div>
        )}
        {openWorkout && <p role="alert" className="text-label text-danger">{t.mine.open_workout}</p>}
        <Button type="submit" busy={busy} className="min-h-[56px] text-body!">{t.setup.create}</Button>
      </div>
    </form>
  );
}
