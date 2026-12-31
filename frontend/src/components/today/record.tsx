// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { loadKind } from "@matias/engine";
import { es, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useEffect, useRef, type CSSProperties } from "react";
import { ProudMatias } from "@/components/ui/matias";
import { loadText } from "@/lib/load-text";

const t = es.today.record;
type Marked = Pick<WorkoutExercise, "name" | "config"> & { record: NonNullable<WorkoutExercise["record"]> };
type Mark = Marked["record"]["best"];

export const withRecord = (exercises: WorkoutExercise[]) => exercises.filter((e): e is WorkoutExercise & Marked => e.record !== null);

const markText = ({ weight, unit, amount }: Mark, { config }: Marked) =>
  weight > 0 && config.measure === "REPS"
    ? interpolate(t.weighted, { load: loadText(loadKind(config), weight, unit), amount })
    : interpolate(t.bare, { amount, unit: es.app.amount[config.measure] });

/** Récord personal: el número crece, una línea se traza debajo y Matías da un salto (DESIGN.md §5.4). */
export function RecordNote({ exercise, fresh, className = "" }: { exercise: Marked; fresh: boolean; className?: string }) {
  const note = useRef<HTMLDivElement>(null);
  // En el celular nace detrás del botón fijo: la página se corre y el botón no. Desde 600 px el botón se movería con ella.
  useEffect(() => { if (fresh && matchMedia("(width < 600px)").matches) note.current?.scrollIntoView({ block: "nearest" }); }, [fresh]);
  return (
    <div ref={note} role="status" className={`flex scroll-mt-[72px] scroll-mb-[calc(208px+env(safe-area-inset-bottom))] items-center gap-24 ${fresh ? "fresh" : ""} ${className}`}>
      <ProudMatias />
      <div className="flex min-w-0 flex-col gap-4">
        <p className="text-label">{interpolate(t.one, { name: exercise.name.charAt(0).toLowerCase() + exercise.name.slice(1) })}</p>
        <p className="font-serif text-title-1 medium:text-display"><span className="record-mark">{markText(exercise.record.best, exercise)}</span></p>
        <p className="text-label font-normal text-text-muted">{interpolate(t.before, { mark: markText(exercise.record.previous, exercise) })}</p>
      </div>
    </div>
  );
}

/** Los récords del día al terminar. Con uno solo, la misma nota; con varios, una lista bajo un solo Matías. */
export function DayRecords({ exercises, fresh }: { exercises: WorkoutExercise[]; fresh: boolean }) {
  const marked = withRecord(exercises);
  if (marked.length === 0) return null;
  if (marked.length === 1) return <RecordNote exercise={marked[0]!} fresh={fresh} />;
  return (
    <section className={`flex flex-col gap-16 ${fresh ? "fresh" : ""}`} aria-labelledby="records">
      <div className="flex items-center gap-24"><ProudMatias /><h3 id="records" className="text-title-1">{interpolate(t.many, { n: marked.length })}</h3></div>
      <ul className="flex flex-col">
        {marked.map((e, i) => (
          <li key={e.exerciseId} style={{ "--i": Math.min(i, 5) } as CSSProperties} className="flex min-h-64 items-center justify-between gap-16 border-t border-border py-12">
            <span className="flex flex-col"><span>{e.name}</span><span className="text-label font-normal text-text-muted">{interpolate(t.before, { mark: markText(e.record.previous, e) })}</span></span>
            <span className="shrink-0 font-serif text-title-2"><span className="record-mark">{markText(e.record.best, e)}</span></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
