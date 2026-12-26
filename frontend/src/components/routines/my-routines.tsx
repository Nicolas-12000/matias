// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { GlobeSimple } from "@phosphor-icons/react/dist/ssr/GlobeSimple";
import { LockSimple } from "@phosphor-icons/react/dist/ssr/LockSimple";
import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { SinceSheet } from "@/components/ui/since-sheet";
import { getDb, useLive } from "@/lib/db";
import { activateRoutine, duplicateRoutine, listRoutines, removeRoutine, updateRoutine, type RoutineRow } from "@/lib/routine-data";
import { useSyncState } from "@/lib/sync-state";
import { useBusy } from "@/lib/use-busy";
import { formatMonth } from "@/lib/workout-text";

const t = es.routines.mine;

/** Todas las propias: cuál se usa, cuál se publica, copiar y borrar (REQ-ROUTINE). */
export function MyRoutines({ onCreate }: { onCreate: () => void }) {
  const routines = useLive(listRoutines, []);
  const account = useSyncState().account;
  const [sure, setSure] = useState<string | null>(null);
  const [since, setSince] = useState<RoutineRow | null>(null);
  const [blocked, setBlocked] = useState(false);
  const [busy, run] = useBusy();
  const act = (action: (db: Awaited<ReturnType<typeof getDb>>) => Promise<unknown>) =>
    void run(async () => setBlocked((await action(await getDb())) === false));
  return (
    <div className="flex flex-col gap-16">
      <p className="max-w-[60ch] text-label font-normal text-text-muted">{account ? t.help : t.helpLocal}</p>
      {blocked && <p role="alert" className="text-label text-danger">{t.open_workout}</p>}
      <ul className="flex flex-col">
        {routines?.map((r) => (
          <li key={r.id} className="flex flex-col gap-8 border-t border-border py-12">
            <div className="flex items-center justify-between gap-12">
              <div className="flex min-w-0 flex-col gap-4">
                <p className="break-words">{r.name}</p>
                {account && <p className="flex items-center gap-8 text-label font-normal text-text-muted">{r.visibility === "PUBLIC" ? <GlobeSimple size={16} className="shrink-0" aria-hidden /> : <LockSimple size={16} className="shrink-0" aria-hidden />}{t.state[r.visibility]}</p>}
                {r.startedOn && <p className="text-label font-normal text-text-muted">{interpolate(t.since.line, { month: formatMonth(r.startedOn) })}</p>}
              </div>
              {r.isActive
                ? <span className="shrink-0 rounded-full border border-accent px-12 py-4 text-label">{t.inUse}</span>
                : <Button variant="secondary" busy={busy} aria-label={interpolate(t.useOf, { name: r.name })} onClick={() => act((db) => activateRoutine(db, r.id))}>{t.use}</Button>}
            </div>
            <div className="flex flex-wrap items-center gap-8">
              {account && <Button variant="secondary" busy={busy} onClick={() => act((db) => updateRoutine(db, r.id, { visibility: r.visibility === "PUBLIC" ? "PRIVATE" : "PUBLIC" }))}>{r.visibility === "PUBLIC" ? <LockSimple size={16} aria-hidden /> : <GlobeSimple size={16} aria-hidden />}{r.visibility === "PUBLIC" ? t.unpublish : t.publish}<span className="sr-only"> {r.name}</span></Button>}
              <Button variant="ghost" busy={busy} onClick={() => act((db) => duplicateRoutine(db, r.id, interpolate(t.copyName, { name: r.name }).slice(0, 200)))}>{t.duplicate}<span className="sr-only"> {r.name}</span></Button>
              <Button variant="ghost" onClick={() => setSince(r)}>{t.since.action}<span className="sr-only">: {r.name}</span></Button>
              {!r.isActive && (sure === r.id
                ? <Button key="sure" variant="danger" busy={busy} onClick={() => act((db) => removeRoutine(db, r.id))}>{t.sure}<span className="sr-only">: {r.name}</span></Button>
                : <Button key="ask" variant="danger" onClick={() => setSure(r.id)}>{t.remove}<span className="sr-only"> {r.name}</span></Button>)}
            </div>
            {sure === r.id && <p role="status" className="text-label font-normal text-text-muted">{t.removeHelp}</p>}
          </li>
        ))}
      </ul>
      {since && <SinceSheet title={since.name} help={t.since.help} since={since.startedOn ?? null} onSave={async (startedOn) => updateRoutine(await getDb(), since.id, { startedOn })} onClose={() => setSince(null)} />}
      <div className="flex flex-wrap gap-8">
        <Button onClick={onCreate}>{t.create}</Button>
        {account && <Link href="/app/routines/community" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.community}</Link>}
      </div>
    </div>
  );
}
