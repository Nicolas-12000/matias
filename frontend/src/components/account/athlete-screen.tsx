// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { notFound, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ProgressScreen } from "@/components/progress/progress-screen";
import { Editor } from "@/components/routines/routines-screen";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import type { AthleteStatus } from "@/lib/auth/athlete";
import { AthleteDb, useGetDb, useLive } from "@/lib/db";
import { createRoutine, loadRoutine } from "@/lib/routine-data";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { useViewState } from "@/lib/use-view-state";
import type { MatiasDatabase } from "@matias/local-db";

const t = es.coaching;
type View = keyof typeof t.athlete.views;
const VIEWS = (Object.keys(t.athlete.views) as View[]).map((value) => ({ value, label: t.athlete.views[value] }));
const STARTING_DAYS = new Set([1, 3, 5]);

/** La rutina y el progreso de una persona que dio acceso, con las mismas pantallas de siempre (REQ-COACH-12). */
export const AthleteScreen = () => <Suspense><FromAddress /></Suspense>;

function FromAddress() {
  const { account } = useSyncState();
  const id = useSearchParams().get("athlete");
  if (account === undefined) return null;
  if (account === null || !id) notFound();
  return <Athlete key={id} id={id} />;
}

function Athlete({ id }: { id: string }) {
  const [name, setName] = useState<string | null>(null);
  const [db, setDb] = useState<MatiasDatabase | null>(null);
  const [status, setStatus] = useState<AthleteStatus>("loading");
  const [problem, setProblem] = useState<"gone" | "failed" | null>(null);
  const [view, setView] = useViewState("athlete-view");
  useEffect(() => {
    let left = false;
    let close = () => {};
    void (async () => {
      const [{ listLinks }, { openAthlete, forgetAthletes }] = await Promise.all([import("@/lib/auth/coaching"), import("@/lib/auth/athlete")]);
      // Antes de mostrar nada: el acceso pudo terminar desde la última vez.
      const active = (await listLinks()).filter((l) => l.role === "COACH" && l.status === "ACTIVE");
      await forgetAthletes(active.map((l) => l.personId));
      if (left) return;
      const link = active.find((l) => l.personId === id);
      if (!link) return setProblem("gone");
      const opened = await openAthlete(id, setStatus);
      if (left) return opened.close();
      close = opened.close;
      setName(link.personName ?? t.noName);
      setDb(opened.db);
    })().catch(() => { if (!left) setProblem("failed"); });
    return () => { left = true; close(); };
  }, [id]);

  const shown: View = view === "progress" ? "progress" : "routine";
  return (
    <div className="flex flex-col gap-24">
      <BackLink href="/app/coaches" name={t.title} />
      {problem && <p role="alert" className="text-danger">{problem === "gone" ? es.errors.COACH_LINK_NOT_ACTIVE : t.failed}</p>}
      {db && (
        <>
          <header className="flex flex-col gap-16 medium:flex-row medium:items-center medium:justify-between">
            <div>
              <h1 className="text-title-1">{name}</h1>
              <p role="status" className={`text-label font-normal ${status === "rejected" ? "text-danger" : "text-text-muted"}`}>{t.athlete.status[status]}</p>
            </div>
            <div className="medium:w-[280px]"><Segmented label={t.athlete.view} options={VIEWS} value={shown} onChange={setView} /></div>
          </header>
          {/* Hasta la primera respuesta la base puede estar vacía: no se dice «no tiene rutina» sin saberlo. */}
          {status !== "loading" && <AthleteDb value={db}>{shown === "routine" ? <Routine /> : <ProgressScreen />}</AthleteDb>}
        </>
      )}
    </div>
  );
}

function Routine() {
  const getDb = useGetDb();
  const routine = useLive(loadRoutine, []);
  const [busy, run] = useBusy();
  if (routine === undefined) return null;
  if (routine) return <Editor routine={routine} />;
  return (
    <div className="flex flex-col items-start gap-16">
      <p className="max-w-[60ch] text-text-muted">{t.athlete.noRoutine}</p>
      <Button busy={busy} onClick={() => void run(async () => createRoutine(await getDb(), es.routines.setup.defaultName, STARTING_DAYS))}>{t.athlete.create}</Button>
    </div>
  );
}
