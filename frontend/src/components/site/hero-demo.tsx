// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Pause } from "@phosphor-icons/react/dist/ssr/Pause";
import { Play } from "@phosphor-icons/react/dist/ssr/Play";
import { es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useEffect, useRef, useState } from "react";
import { ExerciseCard, type CardActions } from "@/components/today/exercise-card";
import { Braid } from "@/components/ui/braid";
import { Button, IconButton } from "@/components/ui/button";

const t = es.site.hero;
const STEP_MS = 1800;
/** Tres series y dos pasos quietos al final, para que se alcance a leer. */
const STEPS = 6;
const REPS = [10, 9, 8];
const SETS = REPS.length;
const NOTHING: CardActions = { save() {}, edit() {}, toggleWarmup() {}, skipWarmups() {}, acceptOffer() {}, setUnit() {}, setIncrement() {} };

const exerciseAt = (saved: number): WorkoutExercise => ({
  exerciseId: "demo", name: "Press de banca con barra", unit: "KG", step: 2.5, reason: "INCREASE", offerAccepted: false, alerts: [], elsewhere: null, needsIncrement: false,
  config: {
    exerciseId: "demo", sets: SETS, repRange: { min: 8, max: 12 }, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false,
    equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null,
  },
  profile: null, target: { sets: REPS.map(() => ({ weight: 65, repGoal: 8 })), reason: "INCREASE" }, warmups: [],
  rows: REPS.map((amount, i) => ({
    setNumber: i + 1, side: null, weight: 65, goal: 8, previous: { weight: 60, unit: "KG", amount: 12 },
    saved: i < saved ? { id: String(i), performedAt: "", weight: 65, unit: "KG", amount } : null,
  })),
});

/** La interfaz real registrando un entreno. Corre solo a la vista y se puede pausar. */
export function HeroDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(1);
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
    const timer = setInterval(() => setStep((s) => (s + 1) % STEPS), STEP_MS);
    return () => clearInterval(timer);
  }, [paused, visible]);

  const saved = Math.min(step, SETS);
  const exercise = exerciseAt(saved);
  const next = exercise.rows[saved];
  const label = next ? interpolate(es.today.saveSet, { n: next.setNumber, weight: formatNumber(65), unit: es.app.units.KG, amount: next.goal }) : es.today.finish;
  return (
    <div ref={ref} className="flex w-full max-w-[400px] flex-col items-center gap-8">
      <p className="sr-only">{t.demo}</p>
      <div inert className="flex w-full flex-col gap-24 rounded-sheet border border-border bg-bg p-16 medium:p-24">
        <div className="flex flex-col gap-12">
          <p className="font-serif text-title-2">{t.day}</p>
          <Braid groups={[{ id: "a", done: REPS.map((_, i) => i < saved) }, { id: "b", done: [false, false, false] }, { id: "c", done: [false, false, false] }]} />
        </div>
        <ExerciseCard exercise={exercise} busy={false} actions={NOTHING} />
        <Button className="min-h-[56px] w-full text-body!">{label}</Button>
      </div>
      <IconButton label={paused ? t.play : t.pause} className="text-text-muted!" onClick={() => setPaused(!paused)}>{paused ? <Play size={20} /> : <Pause size={20} />}</IconButton>
    </div>
  );
}
