// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db";
import { createRoutine } from "@/lib/routine-data";
import { useBusy } from "@/lib/use-busy";

const t = es.routines;

/** Primera vez: solo los días. Todo lo demás tiene un valor que sirve y se cambia después. */
export function RoutineSetup() {
  const [days, setDays] = useState<ReadonlySet<number>>(new Set());
  const [name, setName] = useState<string>(t.setup.defaultName);
  const [missing, setMissing] = useState(false);
  const [busy, run] = useBusy();
  const id = useId();
  const toggle = (day: number) => {
    const next = new Set(days);
    if (!next.delete(day)) next.add(day);
    setDays(next);
    setMissing(false);
  };
  const create = () => {
    if (days.size === 0) { setMissing(true); return; }
    void run(async () => createRoutine(await getDb(), name.trim() || t.setup.defaultName, days));
  };
  return (
    <form className="flex max-w-[640px] flex-1 flex-col gap-32" onSubmit={(e) => { e.preventDefault(); if (!busy) create(); }}>
      <header className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.setup.title}</h1>
        <p className="text-text-muted">{es.today.noRoutine.body}</p>
      </header>
      <fieldset className="flex flex-col gap-12" aria-describedby={missing ? `${id}-error` : undefined}>
        <legend className="mb-12 text-title-2 font-serif">{t.setup.days}</legend>
        <div className="flex gap-4">
          {es.app.days.map((label, i) => {
            const on = days.has(i + 1);
            return (
              <button
                key={label} type="button" aria-pressed={on} aria-label={label} onClick={() => toggle(i + 1)}
                className={`flex h-[80px] min-w-0 flex-1 items-center justify-center rounded-card border text-body transition-colors ${on ? "border-accent bg-accent text-accent-contrast" : "rest-hatch border-border text-text-muted"}`}
              >
                <span className={`rounded-field px-4 ${on ? "" : "bg-bg"}`}>{es.app.daysShort[i]}</span>
              </button>
            );
          })}
        </div>
        <p className="text-label font-normal text-text-muted">{t.restNote}</p>
        {missing && <p id={`${id}-error`} role="alert" className="text-label text-danger">{t.setup.needDay}</p>}
      </fieldset>
      <div className="flex flex-col gap-4">
        <label htmlFor={id} className="text-label text-text-muted">{t.setup.name}</label>
        <input id={id} value={name} maxLength={200} autoComplete="off" onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field border border-border bg-surface px-12" />
      </div>
      <Button type="submit" busy={busy} className="mt-auto min-h-[56px] medium:mt-0">{t.setup.create}</Button>
    </form>
  );
}
