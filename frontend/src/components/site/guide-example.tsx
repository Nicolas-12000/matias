// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { ALLOMETRIC_EXPONENT, relativeStrengthAdjusted, suggestNextTarget, type RoutineExerciseConfig } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { ProgressionDemo } from "./progression-demo";
import { WarmupDemo } from "./warmup-demo";

const t = es.guides;
const CONFIG: RoutineExerciseConfig = {
  exerciseId: "guide", sets: 3, repRange: { min: 8, max: 12 }, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false,
  equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null,
};

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-sheet border border-border bg-surface p-16 medium:p-24">
      <table className="w-full text-left tabular-nums">
        <caption className="pb-16 text-left text-label text-text-muted">{caption}</caption>
        <thead className="text-label text-text-muted"><tr>{head.map((h, i) => <th key={h} scope="col" className={`py-8 font-medium ${i ? "pl-12 text-right" : ""}`}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map(([name, ...cells]) => (
            <tr key={name} className="border-t border-border"><th scope="row" className="py-12 font-normal">{name}</th>{cells.map((c, i) => <td key={i} className="py-12 pl-12 text-right whitespace-nowrap">{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const BEFORE = { body: 100, bench: 70 };
const AFTER = { body: 70, bench: 60 };

function StrengthTable() {
  const s = t.strength;
  const row = (name: string, exponent: number, digits: number) => {
    const [a, b] = [BEFORE, AFTER].map((x) => relativeStrengthAdjusted(x.bench, x.body, exponent)) as [number, number];
    const change = Math.round((b / a - 1) * 100);
    const show = (value: number) => formatNumber(Math.round(value * 10 ** digits) / 10 ** digits);
    return [name, show(a), show(b), `${change < 0 ? "−" : "+"}${Math.abs(change)} %`];
  };
  // Exponente 0 es la fuerza absoluta y 1 la relativa simple: una sola fórmula para las tres filas.
  return <Table caption={interpolate(s.caption, { from: BEFORE.body, to: AFTER.body })} head={[s.measure, s.before, s.after, s.change]} rows={[row(s.absolute, 0, 0), row(s.simple, 1, 2), row(s.adjusted, ALLOMETRIC_EXPONENT, 2)]} />;
}

function DeloadTable() {
  const d = t.deload;
  const last = [10, 9, 8].map((reps, i) => ({ setNumber: i + 1, weight: 80, reps }));
  const target = (isDeload: boolean) => suggestNextTarget(CONFIG, [{ localDate: "2026-01-05", sets: last }], { steps: [80], increment: null }, null, { today: "2026-01-08", phase: null, isDeload, fallbackHistory: [], gymReference: null });
  const row = (name: string, { sets }: ReturnType<typeof target>) => [name, formatNumber(sets[0]?.weight ?? 0), String(sets.length), sets.map((s) => s.repGoal).join(" · ")];
  return <Table caption={d.caption} head={[d.week, d.weight, d.sets, d.reps]} rows={[row(d.normal, target(false)), row(d.light, target(true))]} />;
}

const EXAMPLES = { progression: ProgressionDemo, warmup: WarmupDemo, strength: StrengthTable, deload: DeloadTable };

/** Los números de cada guía los calcula el motor de la app: si cambia una regla, cambia el ejemplo. */
export function GuideExample({ demo }: { demo: keyof typeof EXAMPLES }) {
  const Example = EXAMPLES[demo];
  return <Example />;
}
