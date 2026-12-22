// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleChip } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { GROUP_NAMES, groupOf, GROUPS, primaryOf, saveExercise, type Group, type Muscle } from "@/lib/exercise-data";
import { useBusy } from "@/lib/use-busy";

const t = es.exercises;
const MUSCLES = Object.entries(es.routines.muscles) as Array<[Muscle, string]>;
const EQUIPMENTS = Object.entries(es.routines.equipments) as Array<[ExerciseRow["equipmentType"], string]>;
const MEASURES = (Object.keys(t.measures) as Array<keyof typeof t.measures>).map((value) => ({ value, label: t.measures[value] }));

/** Crear o editar un ejercicio propio. `locked`: ya tiene series, así que lo que les da sentido no cambia. */
export function ExerciseForm({ exercise, name: initialName = "", locked = false, submit, onSaved, onClose }: {
  exercise?: ExerciseRow; name?: string; locked?: boolean; submit: string; onSaved: (saved: Pick<ExerciseRow, "id" | "measure">) => Promise<unknown> | void; onClose: () => void;
}) {
  // La llave nace al abrir: guardar dos veces es el mismo ejercicio.
  const [id] = useState(() => exercise?.id ?? newId());
  const [name, setName] = useState(exercise?.name ?? initialName);
  const [equipmentType, setEquipment] = useState(exercise?.equipmentType ?? null);
  const [muscle, setMuscle] = useState<Muscle | null>(exercise ? (primaryOf(exercise)[0] ?? null) : null);
  const [group, setGroup] = useState<Group | null>(muscle && groupOf(muscle));
  const [helpers, setHelpers] = useState<Muscle[]>(exercise?.muscles.filter((m) => m.role === "SECONDARY").map((m) => m.muscle) ?? []);
  const [measure, setMeasure] = useState(exercise?.measure ?? "REPS");
  const [oneSide, setOneSide] = useState(exercise?.laterality === "UNILATERAL");
  const [busy, run] = useBusy();
  const ready = name.trim() !== "" && equipmentType !== null && muscle !== null;
  const save = () => ready && void run(async () => {
    await saveExercise(await getDb(), id, { name: name.trim(), equipmentType, muscle, helpers, measure, laterality: oneSide ? "UNILATERAL" : "BILATERAL" });
    await onSaved({ id, measure });
  });
  const pickGroup = (next: Group) => {
    setGroup(next);
    // Pecho es un solo músculo: no hay nada más que preguntar. En pierna o brazo falta decir cuál.
    setMuscle(GROUPS[next].length === 1 ? GROUPS[next][0] : null);
  };
  const legend = "mb-8 text-label text-text-muted";
  return (
    <Sheet title={exercise ? exercise.name : t.create} onClose={onClose}>
      <label className="flex flex-col gap-4 text-label text-text-muted">
        {t.name}
        <input value={name} maxLength={200} autoComplete="off" placeholder={t.namePlaceholder} onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field bg-surface-2 px-12 text-body font-normal text-text placeholder:text-text-muted" />
      </label>
      {locked ? <p className="text-label font-normal text-text-muted">{t.locked}</p> : (
        <fieldset>
          <legend className={legend}>{t.equipment}</legend>
          <div className="flex flex-wrap gap-8">{EQUIPMENTS.map(([value, label]) => <ToggleChip key={value} label={label} pressed={equipmentType === value} onToggle={() => setEquipment(value)} />)}</div>
        </fieldset>
      )}
      <fieldset>
        <legend className={legend}>{t.group}</legend>
        <div className="flex flex-wrap gap-8">{GROUP_NAMES.map((g) => <ToggleChip key={g} label={t.groups[g]} pressed={group === g} onToggle={() => pickGroup(g)} />)}</div>
      </fieldset>
      {group && GROUPS[group].length > 1 && (
        <fieldset>
          <legend className={legend}>{t.muscle}</legend>
          <div className="flex flex-wrap gap-8">{GROUPS[group].map((m) => <ToggleChip key={m} label={es.routines.muscles[m]} pressed={muscle === m} onToggle={() => setMuscle(m)} />)}</div>
        </fieldset>
      )}
      {muscle && (
        <fieldset>
          <legend className={legend}>{t.helpers}</legend>
          <div className="flex flex-wrap gap-8">
            {MUSCLES.filter(([value]) => value !== muscle).map(([value, label]) => (
              <ToggleChip key={value} label={label} pressed={helpers.includes(value)} onToggle={() => setHelpers(helpers.includes(value) ? helpers.filter((m) => m !== value) : [...helpers, value])} />
            ))}
          </div>
        </fieldset>
      )}
      {!locked && (
        <>
          <div className="flex flex-col gap-8"><p className="text-label text-text-muted">{t.measure}</p><Segmented label={t.measure} options={MEASURES} value={measure} onChange={setMeasure} /></div>
          <label className="flex min-h-touch items-center justify-between gap-12">{t.oneSide}<input type="checkbox" className="size-24" checked={oneSide} onChange={(e) => setOneSide(e.target.checked)} /></label>
        </>
      )}
      <Button busy={busy} disabled={!ready} onClick={save}>{submit}</Button>
    </Sheet>
  );
}
