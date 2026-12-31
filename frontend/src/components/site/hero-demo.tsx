// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Pause } from "@phosphor-icons/react/dist/ssr/Pause";
import { Play } from "@phosphor-icons/react/dist/ssr/Play";
import type { WeightUnit } from "@matias/engine";
import { es, interpolate } from "@matias/i18n";
import { TYPICAL_BARBELL, type ExerciseRow, type PlannedRow, type WorkoutExercise, type WorkoutRow } from "@matias/local-db";
import { useEffect, useRef, useState } from "react";
import { ExerciseCard, type CardActions } from "@/components/today/exercise-card";
import { SetSheet } from "@/components/today/set-sheet";
import { Braid } from "@/components/ui/braid";
import { Button, IconButton } from "@/components/ui/button";
import { loadText } from "@/lib/load-text";

const t = es.site.hero;
const STEP_MS = 1800;
const REPS = [10, 9, 8];
const GOAL = 8;
const WEIGHTS: Record<WeightUnit, { now: number; before: number }> = { KG: { now: 65, before: 60 }, LB: { now: 145, before: 135 } };
/** Vueltas quietas con todo guardado, para que se alcance a leer antes de empezar de nuevo. */
const REST_TICKS = 2;

type Logged = { weight: number; amount: number } | null;
type State = { sets: Logged[]; rest: number };
const config: WorkoutExercise["config"] = {
  exerciseId: "demo", sets: REPS.length, repRange: { min: 8, max: 12 }, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false,
  equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null,
};
const plan: PlannedRow = {
  id: "demo", routineDayId: "demo", exerciseId: "demo", position: 0, sets: REPS.length, repMin: 8, repMax: 12, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false, warmupSets: null, note: null,
};
const EXERCISE: ExerciseRow = {
  id: "demo", scope: "GLOBAL", name: "Press de banca con barra", equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL",
  bodyweightFactor: null, defaultIncrement: null, archivedAt: null, muscles: [{ muscle: "CHEST", role: "PRIMARY" }],
};
const START: State = { sets: REPS.map(() => null), rest: 0 };

const exerciseOf = (sets: Logged[], unit: WeightUnit, bar: number | null): WorkoutExercise => {
  const { now, before } = WEIGHTS[unit];
  return {
    exerciseId: "demo", name: EXERCISE.name, unit, bodyWeightKg: null, step: 2.5, reason: "INCREASE", offerAccepted: false, alerts: [], elsewhere: null, bars: [], needsIncrement: false, record: null, context: { key: "demo", config, history: [] }, config,
    profile: { ...TYPICAL_BARBELL[unit], barWeight: bar ?? TYPICAL_BARBELL[unit].barWeight }, target: { sets: REPS.map(() => ({ weight: now, repGoal: GOAL })), reason: "INCREASE" }, warmups: [], asksWorkWeight: false, warmupsSkipped: false, rest: { work: 0, warmup: 0 }, chosenWeight: null, plan, exercise: EXERCISE,
    rows: sets.map((set, i) => ({
      setNumber: i + 1, isWarmup: false, side: null, weight: set?.weight ?? now, goal: GOAL, previous: { weight: before, unit, amount: 12 },
      saved: set && { id: String(i), performedAt: "", unit, ...set },
    })),
  };
};

/** La interfaz real, y se puede usar: corre sola hasta que alguien la toca; desde ahí manda la persona. */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [{ sets }, setState] = useState<State>(START);
  const [unit, setUnit] = useState<WeightUnit>("KG");
  const [bar, setBar] = useState<number | null>(null);
  const [editing, setEditing] = useState<WorkoutRow | null>(null);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) queueMicrotask(() => setPaused(true));
    const observer = new IntersectionObserver(([entry]) => setVisible(entry?.isIntersecting ?? false), { threshold: 0.4 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (paused || !visible) return;
    const timer = setInterval(() => setState((s) => {
      const next = s.sets.indexOf(null);
      if (next === -1) return s.rest < REST_TICKS ? { ...s, rest: s.rest + 1 } : START;
      return { sets: s.sets.with(next, { weight: WEIGHTS[unit].now, amount: REPS[next]! }), rest: 0 };
    }), STEP_MS);
    return () => clearInterval(timer);
  }, [paused, visible, unit]);

  const exercise = exerciseOf(sets, unit, bar);
  const next = exercise.rows.find((r) => !r.saved);
  const put = (row: WorkoutRow, value: Logged) => { setState((s) => ({ sets: s.sets.with(row.setNumber - 1, value), rest: 0 })); setEditing(null); };
  const actions: CardActions = {
    save: (row) => put(row, { weight: row.weight ?? 0, amount: row.goal }),
    edit: setEditing,
    setUnit: (to) => { setUnit(to); setBar(null); setState(START); },
    setBar,
    // La demo no trae aproximaciones, ofertas ni saltos por definir: esos controles no se dibujan.
    skipWarmups() {}, chooseWork() {}, acceptOffer() {}, setIncrement() {}, logBodyWeight() {},
  };
  return (
    <div ref={ref} className="flex w-full max-w-[480px] flex-col items-center gap-8">
      <div role="group" aria-label={t.demo} onPointerDownCapture={() => setPaused(true)} onKeyDownCapture={() => setPaused(true)} className="flex w-full flex-col gap-24 rounded-sheet border border-border bg-bg p-16 medium:p-24">
        <div className="flex flex-col gap-12">
          <p className="font-serif text-title-2">{t.day}</p>
          <Braid groups={[{ id: "a", done: sets.map((s) => s !== null) }, { id: "b", done: [false, false, false] }, { id: "c", done: [false, false, false] }]} />
        </div>
        <ExerciseCard exercise={exercise} busy={false} actions={actions} />
        <Button className="min-h-[56px] w-full text-body!" onClick={() => (next ? actions.save(next) : setState(START))}>
          {next ? interpolate(es.today.saveSet, { n: next.setNumber, load: loadText("NORMAL", next.weight ?? 0, unit), amount: next.goal }) : t.again}
        </Button>
      </div>
      <p className="flex items-center text-label font-normal text-text-muted">
        <IconButton label={paused ? t.play : t.pause} className="text-text-muted!" onClick={() => setPaused(!paused)}>{paused ? <Play size={20} /> : <Pause size={20} />}</IconButton>
        {t.tryIt}
      </p>
      {editing && (
        <SetSheet
          exercise={exercise} row={editing} busy={false} onClose={() => setEditing(null)}
          onSave={(weight, amount) => put(editing, { weight, amount })} onRemove={() => put(editing, null)}
        />
      )}
    </div>
  );
}
