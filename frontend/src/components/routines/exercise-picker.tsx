// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ToggleChip } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb, useLive } from "@/lib/db";
import { addExercise, createPersonalExercise, matchesSearch } from "@/lib/routine-data";
import { useViewState } from "@/lib/use-view-state";
import { useBusy } from "@/lib/use-busy";

const t = es.routines;
type Muscle = ExerciseRow["muscles"][number]["muscle"];
type Equipment = ExerciseRow["equipmentType"];
const MUSCLES = Object.entries(t.muscles) as Array<[Muscle, string]>;
const EQUIPMENTS = Object.entries(t.equipments) as Array<[Equipment, string]>;
const primary = (exercise: ExerciseRow) => exercise.muscles.filter((m) => m.role === "PRIMARY").map((m) => m.muscle);
const available = (db: Awaited<ReturnType<typeof getDb>>) => db.table<ExerciseRow>("exercise").filter((e) => e.archivedAt === null).toArray();

/** Queda abierta tras agregar: armar un día son varios ejercicios seguidos. */
export function ExercisePicker({ dayId, added, onClose }: { dayId: string; added: ReadonlySet<string>; onClose: () => void }) {
  const [search, setSearch] = useState("");
  // Un día suele ser de un grupo muscular: el filtro sigue puesto al cerrar y volver a abrir.
  const [storedMuscle, setMuscle] = useViewState("picker-muscle", { inUrl: false });
  const muscle = MUSCLES.find(([value]) => value === storedMuscle)?.[0] ?? null;
  const [creating, setCreating] = useState(false);
  const exercises = useLive(available, []);
  if (creating) return <CreateExercise dayId={dayId} initialName={search.trim()} onClose={onClose} onDone={() => { setSearch(""); setCreating(false); }} />;

  const found = (exercises ?? []).filter((e) => matchesSearch(e.name, search) && (!muscle || primary(e).includes(muscle))).sort((a, b) => a.name.localeCompare(b.name, "es"));
  return (
    <Sheet title={t.add} onClose={onClose}>
      <input
        type="search" aria-label={t.search} placeholder={t.search} value={search} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value)}
        className="min-h-touch w-full shrink-0 rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
      />
      <div role="group" aria-label={t.muscle} className="no-scrollbar -mx-16 flex shrink-0 gap-8 overflow-x-auto px-16 medium:-mx-24 medium:px-24">
        <ToggleChip label={t.allMuscles} pressed={muscle === null} onToggle={() => setMuscle(null)} />
        {MUSCLES.map(([value, label]) => <ToggleChip key={value} label={label} pressed={muscle === value} onToggle={() => setMuscle(muscle === value ? null : value)} />)}
      </div>
      <ul className="scroll-pane -ml-8 flex h-[44dvh] flex-col overscroll-contain">
        {found.map((e) => {
          const isAdded = added.has(e.id);
          return (
            <li key={e.id} className="border-t border-border first:border-t-0">
              <button type="button" aria-disabled={isAdded || undefined} onClick={() => { if (!isAdded) void getDb().then((db) => addExercise(db, dayId, e)); }} className="flex min-h-[56px] w-full items-center justify-between gap-12 px-8 text-left">
                <span className="flex min-w-0 flex-col">
                  <span>{e.name}</span>
                  <span className="text-label font-normal text-text-muted">{isAdded ? t.added : `${primary(e).map((m) => t.muscles[m]).join(", ")} · ${t.equipments[e.equipmentType]}`}</span>
                </span>
                {isAdded ? <Check size={20} className="shrink-0 text-success" aria-hidden /> : <Plus size={20} className="shrink-0 text-accent" aria-hidden />}
              </button>
            </li>
          );
        })}
        {exercises && found.length === 0 && <li className="py-16 text-text-muted">{t.noResults}</li>}
      </ul>
      {search.trim() && <Button variant="secondary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden /><span className="truncate">{interpolate(t.createNew, { name: search.trim() })}</span></Button>}
      <Button onClick={onClose}>{t.done}</Button>
    </Sheet>
  );
}

function CreateExercise({ dayId, initialName, onClose, onDone }: { dayId: string; initialName: string; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(initialName);
  const [equipmentType, setEquipment] = useState<Equipment | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [busy, run] = useBusy();
  const ready = name.trim() !== "" && equipmentType !== null && muscle !== null;
  const create = () => {
    if (!ready) return;
    const id = newId();
    void run(async () => {
      const db = await getDb();
      await createPersonalExercise(db, { id, name: name.trim(), equipmentType, muscle });
      await addExercise(db, dayId, { id, measure: "REPS" });
      onDone();
    });
  };
  return (
    <Sheet title={interpolate(t.createNew, { name: initialName })} onClose={onClose}>
      <label className="flex flex-col gap-4 text-label text-text-muted">
        {t.newName}
        <input value={name} maxLength={200} autoComplete="off" onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field bg-surface-2 px-12 text-body font-normal text-text" />
      </label>
      <fieldset>
        <legend className="mb-8 text-label text-text-muted">{t.equipment}</legend>
        <div className="flex flex-wrap gap-8">{EQUIPMENTS.map(([value, label]) => <ToggleChip key={value} label={label} pressed={equipmentType === value} onToggle={() => setEquipment(value)} />)}</div>
      </fieldset>
      <fieldset>
        <legend className="mb-8 text-label text-text-muted">{t.muscle}</legend>
        <div className="flex flex-wrap gap-8">{MUSCLES.map(([value, label]) => <ToggleChip key={value} label={label} pressed={muscle === value} onToggle={() => setMuscle(value)} />)}</div>
      </fieldset>
      <Button busy={busy} disabled={!ready} onClick={create}>{t.create}</Button>
    </Sheet>
  );
}
