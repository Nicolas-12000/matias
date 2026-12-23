// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { newId, type ExerciseRow } from "@matias/local-db";
import { useRef, useState } from "react";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { errorText } from "@/lib/error-text";
import { useLive } from "@/lib/db";
import { findExercises, primaryOf, type ExerciseInput } from "@/lib/exercise-data";
import { useBusy } from "@/lib/use-busy";
import { useViewState } from "@/lib/use-view-state";
import { AdminPage } from "./admin-page";

const t = es.admin.catalog;
const SHOW = [{ value: "active", label: t.active }, { value: "archived", label: t.archived }] as const;
const api = () => import("@/lib/auth/catalog");
type Open = { kind: "create" } | { kind: "view" | "edit"; exercise: ExerciseRow } | null;

export function CatalogScreen() {
  const [open, setOpen] = useState<Open>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const show = (next: Open) => { setNotice(null); setOpen(next); };
  const done = (message: string) => { setNotice(message); setOpen(null); };
  return (
    <AdminPage title={es.admin.tabs.catalog} intro={t.intro} action={<Button className="shrink-0" onClick={() => show({ kind: "create" })}><Plus size={16} aria-hidden />{t.create}</Button>}>
      {notice && <p role="status" className="text-success">{notice}</p>}
      <CatalogList onOpen={(exercise) => show({ kind: "view", exercise })} />
      {open?.kind === "create" && <CreateExercise onDone={done} onClose={() => setOpen(null)} />}
      {open?.kind === "view" && <CatalogSheet exercise={open.exercise} onEdit={() => setOpen({ kind: "edit", exercise: open.exercise })} onDone={done} onClose={() => setOpen(null)} />}
      {open?.kind === "edit" && (
        <ExerciseForm
          exercise={open.exercise} note={es.exercises.forEveryone} locked={es.exercises.lockedCatalog} submit={es.app.save} onClose={() => setOpen(null)}
          save={async (input) => (await api()).updateCatalogExercise(open.exercise.id, input)} onSaved={() => done(interpolate(t.saved, { name: open.exercise.name }))}
        />
      )}
    </AdminPage>
  );
}

function CatalogList({ onOpen }: { onOpen: (exercise: ExerciseRow) => void }) {
  const [stored, setSearch] = useViewState("catalog-search", { inUrl: false });
  const [shown, setShown] = useViewState("catalog-show", { inUrl: false });
  const archived = shown === "archived";
  const all = useLive((db) => db.table<ExerciseRow>("exercise").where("scope").equals("GLOBAL").toArray(), []);
  if (!all) return <p role="status" className="text-text-muted">{es.app.loading}</p>;
  const found = findExercises(all.filter((e) => (e.archivedAt !== null) === archived), stored ?? "");
  return (
    <>
      <div className="flex flex-col gap-12 medium:flex-row medium:items-center">
        <input
          type="search" aria-label={es.routines.search} placeholder={es.routines.search} value={stored ?? ""} autoComplete="off" enterKeyHint="search" onChange={(e) => setSearch(e.target.value || null)}
          className="min-h-touch w-full min-w-0 flex-1 rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
        />
        <div className="medium:w-[280px]"><Segmented label={t.show} options={SHOW} value={archived ? "archived" : "active"} onChange={setShown} /></div>
      </div>
      <p role="status" className="-mb-12 text-label font-normal text-text-muted">{found.length === 0 ? t.none : found.length === 1 ? t.countOne : interpolate(t.count, { n: found.length })}</p>
      {found.length > 0 && (
        <ul className="grid overflow-hidden rounded-card border border-border bg-surface medium:grid-cols-2">
          {found.map((e) => (
            <li key={e.id} className="-mt-px border-t border-border medium:even:border-l">
              <button type="button" aria-haspopup="dialog" onClick={() => onOpen(e)} className="flex min-h-64 w-full items-center justify-between gap-12 px-16 py-8 text-left transition-colors duration-[120ms] hover:bg-surface-2">
                <span className="flex min-w-0 flex-col"><span>{e.name}</span><span className="text-label font-normal text-text-muted">{describe(e)}</span></span>
                <CaretRight size={16} className="shrink-0 text-text-muted" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const describe = (e: ExerciseRow) => `${primaryOf(e).map((m) => es.routines.muscles[m]).join(", ")} · ${es.routines.equipments[e.equipmentType]}`;

function CreateExercise({ onDone, onClose }: { onDone: (message: string) => void; onClose: () => void }) {
  // Lo mismo reintentado lleva la misma llave; otro contenido es otro ejercicio.
  const sent = useRef<{ body: string; key: string; name: string }>(undefined);
  const save = async (input: ExerciseInput) => {
    const body = JSON.stringify(input);
    if (sent.current?.body !== body) sent.current = { body, key: newId(), name: input.name };
    await (await api()).createCatalogExercise(input, sent.current.key);
  };
  return <ExerciseForm note={t.createHelp} submit={t.create} save={save} onSaved={() => onDone(interpolate(t.created, { name: sent.current!.name }))} onClose={onClose} />;
}

function CatalogSheet({ exercise, onEdit, onDone, onClose }: { exercise: ExerciseRow; onEdit: () => void; onDone: (message: string) => void; onClose: () => void }) {
  const [sure, setSure] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const archive = () => void run(async () => {
    try { await (await api()).archiveCatalogExercise(exercise.id); onDone(interpolate(t.archivedDone, { name: exercise.name })); } catch (error) { setFailure(errorText(error, es.people.failed)); }
  });
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <p className="-mt-12 text-text-muted">{describe(exercise)}{exercise.archivedAt !== null && ` · ${t.isArchived}`}</p>
      {exercise.archivedAt === null && (
        <div className="flex flex-col gap-12">
          <Button variant="secondary" onClick={onEdit}>{es.exercises.editCatalog}</Button>
          {sure && <p role="alert">{t.archiveHelp}</p>}
          {sure ? <Button key="sure" variant="danger" busy={busy} onClick={archive}>{t.archiveSure}</Button> : <Button key="first" variant="danger" onClick={() => setSure(true)}>{t.archive}</Button>}
        </div>
      )}
      {failure && <p role="alert" className="text-label font-normal text-danger">{failure}</p>}
    </Sheet>
  );
}
