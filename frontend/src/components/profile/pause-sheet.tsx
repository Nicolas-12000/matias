// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { Trash } from "@phosphor-icons/react/dist/ssr/Trash";
import { isPausedOn } from "@matias/engine";
import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { getDb, useLive } from "@/lib/db";
import { periodText } from "@/lib/pause-text";
import { deletePeriod, listPauses, savePeriod, type Period } from "@/lib/profile-data";
import { useBusy } from "@/lib/use-busy";
import { shiftDate, weekStart } from "@/lib/workout-text";
import { PeriodSheet } from "./profile-sheets";

const t = es.profile.pause;

/** Las pausas de la persona: declarar una con un toque, elegir fechas, corregirlas o borrarlas (REQ-PROGRESS-6). */
export function PauseSheet({ today, onClose }: { today: string; onClose: () => void }) {
  const pauses = useLive(listPauses, []);
  const [editing, setEditing] = useState<Period | "new" | null>(null);
  const [showPast, setShowPast] = useState(false);
  const [busy, run] = useBusy();
  if (editing) return <PeriodSheet key="dates" kind="pausePeriod" period={editing === "new" ? null : editing} today={today} onClose={() => setEditing(null)} />;

  const monday = weekStart(today);
  const sunday = shiftDate(monday, 6);
  const wholeWeek = pauses?.some((p) => p.startsOn <= monday && p.endsOn >= sunday);
  const past = pauses?.filter((p) => p.endsOn < today) ?? [];
  const shown = showPast ? pauses : pauses?.filter((p) => p.endsOn >= today);
  const pause = (startsOn: string, endsOn: string) => void run(async () => savePeriod(await getDb(), "pausePeriod", { id: newId(), startsOn, endsOn }));
  return (
    <Sheet key="list" title={t.title} onClose={onClose}>
      <p className="text-text-muted">{t.none}</p>
      <section aria-labelledby="pause-quick" className="flex flex-col gap-8">
        <h3 id="pause-quick" className="text-label text-text-muted">{t.quick}</h3>
        <div className="grid grid-cols-2 gap-8">
          <Button variant="secondary" busy={busy} disabled={!pauses || isPausedOn(pauses, today)} onClick={() => pause(today, today)}>{t.today}</Button>
          <Button variant="secondary" busy={busy} disabled={!pauses || wholeWeek} onClick={() => pause(monday, sunday)}>{t.week}</Button>
          <Button variant="secondary" className="col-span-2" onClick={() => setEditing("new")}>{t.dates}</Button>
        </div>
      </section>
      {pauses && pauses.length > 0 && (
        <section aria-labelledby="pause-list" className="flex flex-col gap-4">
          <h3 id="pause-list" className="text-label text-text-muted">{t.list}</h3>
          <ul className="flex flex-col">
            {shown?.map((p) => {
              const period = periodText(p);
              return (
                <li key={p.id} className="flex items-center gap-8 border-t border-border first:border-t-0">
                  <button type="button" aria-label={interpolate(t.edit, { period })} onClick={() => setEditing(p)} className="flex min-h-touch min-w-0 flex-1 items-center gap-8 text-left">{period}<CaretRight size={16} className="text-text-muted" aria-hidden /></button>
                  <IconButton label={interpolate(t.remove, { period })} className="-mr-12" disabled={busy} onClick={() => void run(async () => deletePeriod(await getDb(), "pausePeriod", p.id))}><Trash size={20} /></IconButton>
                </li>
              );
            })}
          </ul>
          {/* Las pasadas siguen guardadas: de ellas sale la racha. */}
          {past.length > 0 && <Button variant="ghost" aria-expanded={showPast} className="-ml-16 self-start" onClick={() => setShowPast(!showPast)}>{showPast ? t.hidePast : interpolate(t.past, { n: past.length })}</Button>}
        </section>
      )}
    </Sheet>
  );
}
