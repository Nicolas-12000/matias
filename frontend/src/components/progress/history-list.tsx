// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretRight } from "@phosphor-icons/react/dist/ssr/CaretRight";
import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import type { SessionSummaryRow } from "@/lib/progress-data";
import { formatDate } from "@/lib/workout-text";
import { SessionSheet } from "./session-sheet";

const h = es.progress.history;

/** Un día sin nombre se reconoce por lo que más se trabajó. */
const nameOf = ({ title, muscles }: SessionSummaryRow) => title ?? (muscles.map((m, i) => (i ? es.routines.muscles[m].toLowerCase() : es.routines.muscles[m])).join(h.and) || h.free);

/** Entrenos guardados; al tocar uno se abre para verlo o corregirlo. */
export function HistoryList({ rows }: { rows: SessionSummaryRow[] }) {
  const [open, setOpen] = useState<{ id: string; title: string } | null>(null);
  return (
    <>
      <ul className="-my-8 flex flex-col">
        {rows.map((row) => {
          const { session, sets, exercises } = row;
          const status = session.status in h.status ? h.status[session.status as keyof typeof h.status] : null;
          return (
            <li key={session.id} className="border-t border-border first:border-t-0">
              <button type="button" onClick={() => setOpen({ id: session.id, title: nameOf(row) })} className="flex min-h-64 w-full items-center gap-12 py-8 text-left">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{nameOf(row)}</span>
                  <span className="truncate text-label font-normal text-text-muted">{status && `${status} · `}{interpolate(h.line, { sets: sets === 1 ? es.progress.consistency.oneSet : interpolate(es.progress.consistency.done, { sets }), exercises: exercises.join(", ") })}</span>
                </span>
                <span className="shrink-0 text-label text-text-muted">{formatDate(session.localDate)}</span>
                <CaretRight size={16} className="shrink-0 text-text-muted" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      {open && <SessionSheet id={open.id} title={open.title} onClose={() => setOpen(null)} />}
    </>
  );
}
