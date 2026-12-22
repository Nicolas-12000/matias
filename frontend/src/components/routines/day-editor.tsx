// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowDown } from "@phosphor-icons/react/dist/ssr/ArrowDown";
import { ArrowUp } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { InlineTitle } from "@/components/ui/inline-title";
import { getDb } from "@/lib/db";
import { copyDay, movePlan, updateDay, type RoutineView } from "@/lib/routine-data";
import { primaryOf } from "@/lib/exercise-data";
import { planText } from "@/lib/workout-text";
import { ExercisePicker } from "./exercise-picker";
import { PlanSheet } from "./plan-sheet";

const t = es.routines;
const KINDS = [{ value: "WORKOUT", label: t.workout }, { value: "REST", label: t.rest }] as const;

export function DayEditor({ day, days }: { day: RoutineView["days"][number]; days: RoutineView["days"] }) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const dayName = es.app.days[day.dayOfWeek - 1]!;
  const { items } = day;
  const ready = days.filter((d) => d.id !== day.id && d.kind === "WORKOUT" && d.items.length > 0);
  const edited = items.find((i) => i.plan.id === editing);
  const move = (index: number, direction: 1 | -1) => void getDb().then((db) => movePlan(db, items, index, direction));
  return (
    <section aria-label={dayName} className="flex min-w-0 flex-1 flex-col gap-16 expanded:rounded-card expanded:border expanded:border-border expanded:bg-surface expanded:p-24">
      <div className="flex flex-wrap items-center justify-between gap-x-24 gap-y-8">
        <h2 className="text-title-2">{dayName}</h2>
        <div className="w-full medium:w-[240px]"><Segmented label={interpolate(t.kindLabel, { day: dayName })} options={KINDS} value={day.kind} onChange={(kind) => void getDb().then((db) => updateDay(db, day, { kind }))} /></div>
      </div>

      {day.kind === "REST" ? (
        <div className="rest-hatch flex min-h-[160px] items-center justify-center rounded-card border border-border p-24">
          <p className="max-w-[40ch] rounded-field bg-bg px-12 py-8 text-center text-text-muted">{items.length > 0 ? t.restKeeps : t.restNote}</p>
        </div>
      ) : (
        <>
          <InlineTitle label={t.dayTitle} value={day.title ?? ""} placeholder={t.dayTitleHint} className="mx-0! border-border! bg-bg! px-16! font-sans! text-body" onSave={(title) => void getDb().then((db) => updateDay(db, day, { title: title || null }))} />
          {items.length === 0 ? <p className="pt-24 text-center text-text-muted">{t.noExercises}</p> : (
            <ol className="flex flex-col rounded-card border border-border bg-surface expanded:bg-bg">
              {items.map(({ plan, exercise }, i) => (
                <li key={plan.id} className="flex items-center border-t border-border pr-4 first:border-t-0">
                  <button type="button" aria-haspopup="dialog" aria-label={`${interpolate(t.edit, { name: exercise.name })}, ${planText({ sets: plan.sets, repRange: { min: plan.repMin, max: plan.repMax } })}`} onClick={() => setEditing(plan.id)} className="flex min-h-64 min-w-0 flex-1 items-center justify-between gap-12 py-8 pr-12 pl-16 text-left">
                    <span className="flex min-w-0 flex-col">
                      <span>{exercise.name}</span>
                      <span className="text-label font-normal text-text-muted">
                        {primaryOf(exercise).map((m) => t.muscles[m]).join(", ")}{plan.setScheme === "TOP_SET_BACKOFF" && ` · ${t.schemes.TOP_SET_BACKOFF}`}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-field bg-surface-2 px-12 py-8 text-label whitespace-nowrap">{planText({ sets: plan.sets, repRange: { min: plan.repMin, max: plan.repMax } })}</span>
                  </button>
                  {items.length > 1 && (
                    <>
                      <IconButton label={interpolate(t.moveUp, { name: exercise.name })} disabled={i === 0} onClick={() => move(i, -1)} className="text-text-muted!"><ArrowUp size={16} /></IconButton>
                      <IconButton label={interpolate(t.moveDown, { name: exercise.name })} disabled={i === items.length - 1} onClick={() => move(i, 1)} className="-ml-8 text-text-muted!"><ArrowDown size={16} /></IconButton>
                    </>
                  )}
                </li>
              ))}
            </ol>
          )}
          <Button variant={items.length === 0 ? "primary" : "secondary"} className="min-h-[56px]" onClick={() => setAdding(true)}><Plus size={20} aria-hidden />{t.add}</Button>
          {items.length === 0 && ready.length > 0 && (
            <div className="flex flex-col gap-8">
              <p className="text-label text-text-muted">{t.copyFrom}</p>
              <div className="flex flex-wrap gap-8">
                {ready.map((d) => (
                  <Button key={d.id} variant="secondary" onClick={() => void getDb().then((db) => copyDay(db, d, day))}>
                    {interpolate(d.items.length === 1 ? t.copyOne : t.copy, { day: d.title || es.app.days[d.dayOfWeek - 1]!, n: d.items.length })}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {adding && <ExercisePicker dayId={day.id} added={new Set(items.map((i) => i.exercise.id))} onClose={() => setAdding(false)} />}
      {edited && <PlanSheet item={edited} onClose={() => setEditing(null)} />}
    </section>
  );
}
