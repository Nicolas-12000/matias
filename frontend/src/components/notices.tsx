// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Bell } from "@phosphor-icons/react/dist/ssr/Bell";
import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Link } from "@/components/ui/link";
import { Sheet } from "@/components/ui/sheet";
import { useLive } from "@/lib/db";
import { loadNotices, type Notice } from "@/lib/notices";

const t = es.app.notices;
const HREF = { workout: "/app", autoClosed: "/app", weighIn: "/app/progress" } as const;
const detail = (n: Notice) => (n.kind !== "workout" ? t[n.kind].body : n.left === 0 ? t.workout.done : n.left === 1 ? t.workout.one : interpolate(t.workout.body, { n: n.left }));

/** La campana de la navegación y su hoja (REQ-NOTICE-1). */
export function Notices({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const notices = useLive((db) => loadNotices(db), []) ?? [];
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${className} text-text-muted hover:text-text`}>
        <span className="relative">
          <Bell size={24} weight="light" aria-hidden />
          {notices.length > 0 && <span className="absolute top-0 right-0 size-8 rounded-full bg-accent" />}
        </span>
        {t.title}
        {notices.length > 0 && <span className="sr-only">, {interpolate(t.count, { n: notices.length })}</span>}
      </button>
      {open && (
        <Sheet title={t.title} onClose={() => setOpen(false)}>
          {notices.length === 0 ? <p className="pb-16 text-text-muted">{t.none}</p> : (
            <ul className="flex flex-col">
              {notices.map((n) => (
                <li key={n.kind} className="border-t border-border first:border-t-0">
                  <Link href={HREF[n.kind]} onClick={() => setOpen(false)} className="flex min-h-[56px] flex-col justify-center py-8">
                    <span>{t[n.kind].title}</span>
                    <span className="text-label font-normal text-text-muted">{detail(n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </>
  );
}
