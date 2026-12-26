// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import type { ExerciseRow } from "@matias/local-db";
import { useState } from "react";
import { PlanFields } from "@/components/routines/plan-fields";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ToggleChip } from "@/components/ui/choice";
import { Link } from "@/components/ui/link";
import { Panel } from "@/components/ui/panel";
import { Sheet } from "@/components/ui/sheet";
import { getDb, useLive } from "@/lib/db";
import { deleteExercise, exerciseUse, findExercises, GROUP_NAMES, GROUPS, primaryOf } from "@/lib/exercise-data";
import { addExercise, loadRoutine, removePlan, updatePlan, type RoutineView } from "@/lib/routine-data";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { useViewState } from "@/lib/use-view-state";
import { planText } from "@/lib/workout-text";
import { ExerciseForm } from "./exercise-form";

const t = es.exercises;
type Open = { kind: "create" } | { kind: "view" | "edit"; id: string } | null;

/** Todos los ejercicios por parte del cuerpo y músculo. Tocar uno dice qué trabaja y en qué días va. */
export function ExercisesScreen() {
  const [stored, setSearch] = useViewState("exercise-search", { inUrl: false });
  const search = stored ?? "";
  const [open, setOpen] = useState<Open>(null);
  const exercises = useLive((db) => db.table<ExerciseRow>("exercise").filter((e) => e.archivedAt === null).toArray(), []);
  const routine = useLive(loadRoutine, []);
  const found = findExercises(exercises ?? [], search);
  const chosen = open && open.kind !== "create" ? exercises?.find((e) => e.id === open.id) : undefined;
  const close = () => setOpen(null);
  return (
    <div className="flex flex-col gap-24">
      <BackLink href="/app/routines" name={es.routines.title} />
      <header className="flex flex-col gap-16 medium:flex-row medium:items-end medium:justify-between">
        <div className="flex flex-col gap-4"><h1 className="text-title-1">{t.title}</h1><p className="text-text-muted">{t.intro}</p></div>
        <Button onClick={() => setOpen({ kind: "create" })}><Plus size={20} aria-hidden />{t.create}</Button>
      </header>
      <input
        type="search" aria-label={es.routines.search} placeholder={es.routines.search} value={search} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value || null)}
        className="min-h-touch w-full rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
      />
      {exercises && found.length === 0 && <p role="status" className="py-32 text-center text-text-muted">{interpolate(t.none, { name: search.trim() })}</p>}
      <div className="columns-1 gap-24 medium:columns-2 large:columns-3">
        {GROUP_NAMES.map((group) => {
          const muscles = GROUPS[group].map((muscle) => ({ muscle, own: found.filter((e) => primaryOf(e)[0] === muscle) })).filter(({ own }) => own.length > 0);
          return muscles.length > 0 && (
            <Panel key={group} about={t.groups[group]} title={t.groups[group]} className="mb-24 break-inside-avoid">
              <div className="scroll-pane flex flex-col gap-16 expanded:max-h-[440px]">
              {muscles.map(({ muscle, own }) => (
                <div key={muscle} className="flex flex-col">
                  {GROUPS[group].length > 1 && <h3 className="pb-4 text-label text-text-muted">{es.routines.muscles[muscle]}</h3>}
                  <ul className="flex flex-col">
                    {own.map((e) => (
                      <li key={e.id} className="border-t border-border">
                        <button type="button" aria-haspopup="dialog" onClick={() => setOpen({ kind: "view", id: e.id })} className="flex min-h-touch w-full items-center justify-between gap-12 py-8 text-left">
                          <span className="min-w-0">{e.name}</span>
                          <span className="shrink-0 text-label font-normal text-text-muted">{e.scope === "PERSONAL" ? t.mine : es.routines.equipments[e.equipmentType]}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              </div>
            </Panel>
          );
        })}
      </div>
      {open?.kind === "create" && <ExerciseForm name={found.length === 0 ? search.trim() : ""} submit={t.create} days={routine?.days.filter((d) => d.kind === "WORKOUT")} onClose={close} onSaved={(id) => { setSearch(null); setOpen({ kind: "view", id }); }} />}
      {chosen && open?.kind === "view" && <ExerciseSheet key={chosen.id} exercise={chosen} onClose={close} onEdit={() => setOpen({ kind: "edit", id: chosen.id })} />}
      {chosen && open?.kind === "edit" && <EditExercise exercise={chosen} days={routine?.days.filter((d) => d.kind === "WORKOUT") ?? []} onSaved={(id) => setOpen({ kind: "view", id })} onClose={close} />}
    </div>
  );
}

/** El propio se edita; el del catálogo se vuelve una versión propia, o cambia para todos si quien edita lo administra. */
function EditExercise({ exercise, days, onSaved, onClose }: { exercise: ExerciseRow; days: RoutineView["days"]; onSaved: (id: string) => void; onClose: () => void }) {
  const use = useLive((db) => exerciseUse(db, exercise.id), [exercise.id]);
  const admin = useSyncState().account?.role === "ADMIN";
  if (!use) return null;
  const shared = { exercise, days, submit: es.app.save, onSaved, onClose };
  if (exercise.scope === "GLOBAL" && admin) {
    return <ExerciseForm {...shared} note={t.forEveryone} locked={t.lockedCatalog} save={async (input) => (await import("@/lib/auth/catalog")).updateCatalogExercise(exercise.id, input)} />;
  }
  return <ExerciseForm {...shared} note={exercise.scope === "GLOBAL" ? t.forks : undefined} locked={use.logged && t.locked} />;
}

function ExerciseSheet({ exercise, onClose, onEdit }: { exercise: ExerciseRow; onClose: () => void; onEdit: () => void }) {
  const live = useLive(async (db) => ({ use: await exerciseUse(db, exercise.id), routine: await loadRoutine(db) }), [exercise.id]);
  const [busy, run] = useBusy();
  const admin = useSyncState().account?.role === "ADMIN";
  const [openDay, setOpenDay] = useState<string | null>();
  const helpers = exercise.muscles.filter((m) => m.role === "SECONDARY").map((m) => es.routines.muscles[m.muscle].toLowerCase());
  const days = live?.routine?.days.filter((d) => d.kind === "WORKOUT") ?? [];
  const mine = exercise.scope === "PERSONAL";
  const planned = days.flatMap((d) => d.items.filter((i) => i.exercise.id === exercise.id).map(({ plan }) => ({ day: d, plan })));
  // El primero ya viene abierto: series y aproximaciones se editan sin buscar cómo.
  const shown = openDay === undefined ? planned[0]?.day.id : openDay;
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <p className="-mt-12 text-text-muted">
        {primaryOf(exercise).map((m) => es.routines.muscles[m]).join(", ")} · {es.routines.equipments[exercise.equipmentType]}{helpers.length > 0 && `. ${interpolate(t.helped, { muscles: helpers.join(", ") })}`}
      </p>
      {days.length > 0 && (
        <fieldset>
          <legend className="mb-8 text-label text-text-muted">{t.addTo}</legend>
          <div className="flex flex-wrap gap-8">
            {days.map((d) => {
              const plan = d.items.find((i) => i.exercise.id === exercise.id)?.plan;
              return <ToggleChip key={d.id} label={es.app.days[d.dayOfWeek - 1]!} pressed={plan !== undefined} onToggle={() => void run(async () => { const db = await getDb(); await (plan ? removePlan(db, plan.id) : addExercise(db, d.id, exercise)); setOpenDay(plan ? null : d.id); })} />;
            })}
          </div>
          {planned.length === 0 && <p className="mt-8 text-label font-normal text-text-muted">{t.noDay}</p>}
        </fieldset>
      )}
      {planned.length > 0 && (
        <section aria-label={t.plan} className="flex flex-col">
          <h3 className="pb-8 text-label text-text-muted">{t.plan}</h3>
          {planned.map(({ day, plan }) => {
            const isOpen = shown === day.id;
            return (
              <div key={plan.id} className="border-t border-border">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpenDay(isOpen ? null : day.id)} className="flex min-h-[56px] w-full items-center justify-between gap-12 py-8 text-left">
                  <span className="flex min-w-0 flex-col">
                    <span>{interpolate(t.planOf, { day: es.app.days[day.dayOfWeek - 1]!, plan: planText({ sets: plan.sets, repRange: { min: plan.repMin, max: plan.repMax }, measure: exercise.measure }) })}</span>
                    <span className="text-label font-normal text-text-muted">{es.routines.schemes[plan.setScheme]}, {plan.warmupEnabled ? t.withWarmups : t.withoutWarmups}</span>
                  </span>
                  <CaretDown size={16} aria-hidden className={`shrink-0 text-text-muted transition-transform duration-[180ms] ${isOpen ? "rotate-180" : ""}`} />
                </button>
                {isOpen && <div className="pb-16"><PlanFields plan={plan} measure={exercise.measure} compound={exercise.muscles.some((m) => m.role === "SECONDARY")} onChange={(changes) => void getDb().then((db) => updatePlan(db, plan, changes))} /></div>}
              </div>
            );
          })}
        </section>
      )}
      {live?.use.logged && <Link href={`/app/progress?exercise=${exercise.id}`} className="inline-flex min-h-touch items-center self-start text-label text-accent underline underline-offset-4">{t.progress}</Link>}
      {live && (
        <div className="flex flex-wrap items-center gap-8">
          <Button variant="secondary" onClick={onEdit}>{mine ? t.edit : admin ? t.editCatalog : t.editOwn}</Button>
          {mine && !live.use.logged && live.use.dayIds.length === 0 && <Button variant="danger" busy={busy} onClick={() => void run(async () => { await deleteExercise(await getDb(), exercise.id); onClose(); })}>{t.remove}</Button>}
          {mine && !live.use.logged && live.use.dayIds.length > 0 && <p className="text-label font-normal text-text-muted">{t.inUse}</p>}
        </div>
      )}
    </Sheet>
  );
}
