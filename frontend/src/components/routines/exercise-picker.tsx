// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import type { ExerciseRow, MatiasDatabase } from "@matias/local-db";
import { useContext, useState } from "react";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { Button } from "@/components/ui/button";
import { ToggleChip } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { AthleteDb, useGetDb, useLive } from "@/lib/db";
import { findExercises, GROUP_NAMES, groupOf, primaryOf } from "@/lib/exercise-data";
import { addExercise } from "@/lib/routine-data";
import { useViewState } from "@/lib/use-view-state";

const t = es.routines;
const available = (db: MatiasDatabase) => db.table<ExerciseRow>("exercise").filter((e) => e.archivedAt === null).toArray();

/** Queda abierta tras agregar: armar un día son varios ejercicios seguidos. */
export function ExercisePicker({ dayId, added, onClose }: { dayId: string; added: ReadonlySet<string>; onClose: () => void }) {
  const getDb = useGetDb();
  // Un ejercicio propio es de quien lo crea: un entrenador elige entre los que la persona ya tiene.
  const athlete = useContext(AthleteDb) !== null;
  const [search, setSearch] = useState("");
  // Un día suele ser de un grupo muscular: el filtro sigue puesto al cerrar y volver a abrir.
  const [storedGroup, setGroup] = useViewState("picker-group", { inUrl: false });
  const group = GROUP_NAMES.find((g) => g === storedGroup) ?? null;
  const [creating, setCreating] = useState(false);
  const exercises = useLive(available, []);
  if (creating) {
    return (
      <ExerciseForm
        name={search.trim()} submit={t.create} dayId={dayId} onClose={onClose}
        onSaved={() => { setSearch(""); setCreating(false); }}
      />
    );
  }

  const found = findExercises(exercises ?? [], search).filter((e) => !group || primaryOf(e).some((m) => groupOf(m) === group));
  return (
    <Sheet title={t.add} onClose={onClose}>
      <input
        type="search" aria-label={t.search} placeholder={t.search} value={search} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value)}
        className="min-h-touch w-full shrink-0 rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
      />
      <div role="group" aria-label={t.muscle} className="no-scrollbar -mx-16 flex shrink-0 gap-8 overflow-x-auto px-16 medium:-mx-24 medium:px-24">
        <ToggleChip label={t.allMuscles} pressed={group === null} onToggle={() => setGroup(null)} />
        {GROUP_NAMES.map((g) => <ToggleChip key={g} label={es.exercises.groups[g]} pressed={group === g} onToggle={() => setGroup(group === g ? null : g)} />)}
      </div>
      <ul className="scroll-pane -ml-8 flex h-[44dvh] flex-col overscroll-contain">
        {found.map((e) => {
          const isAdded = added.has(e.id);
          return (
            <li key={e.id} className="border-t border-border first:border-t-0">
              <button type="button" aria-disabled={isAdded || undefined} onClick={() => { if (!isAdded) void getDb().then((db) => addExercise(db, dayId, e)); }} className="flex min-h-[56px] w-full items-center justify-between gap-12 px-8 text-left">
                <span className="flex min-w-0 flex-col">
                  <span>{e.name}</span>
                  <span className="text-label font-normal text-text-muted">{isAdded ? t.added : `${primaryOf(e).map((m) => t.muscles[m]).join(", ")} · ${t.equipments[e.equipmentType]}`}</span>
                </span>
                {isAdded ? <Check size={20} className="shrink-0 text-success" aria-hidden /> : <Plus size={20} className="shrink-0 text-accent" aria-hidden />}
              </button>
            </li>
          );
        })}
        {exercises && found.length === 0 && <li className="py-16 text-text-muted">{t.noResults}</li>}
      </ul>
      {!athlete && <Button variant="secondary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden /><span className="truncate">{search.trim() ? interpolate(t.createNew, { name: search.trim() }) : t.createOwn}</span></Button>}
      <Button onClick={onClose}>{t.done}</Button>
    </Sheet>
  );
}
