// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ArrowUUpLeft } from "@phosphor-icons/react/dist/ssr/ArrowUUpLeft";
import { Barbell } from "@phosphor-icons/react/dist/ssr/Barbell";
import { Bell } from "@phosphor-icons/react/dist/ssr/Bell";
import { ClipboardText } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { Scales } from "@phosphor-icons/react/dist/ssr/Scales";
import { Trash } from "@phosphor-icons/react/dist/ssr/Trash";
import { WarningCircle } from "@phosphor-icons/react/dist/ssr/WarningCircle";
import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Button, IconButton } from "@/components/ui/button";
import { Link } from "@/components/ui/link";
import { Sheet } from "@/components/ui/sheet";
import { getDb, useLive } from "@/lib/db";
import { loadNotices, markNotices, type Notice } from "@/lib/notices";
import { formatDate } from "@/lib/workout-text";

const t = es.app.notices;
const HREF = { workout: "/app", autoClosed: "/app", weighIn: "/app/progress", coach: "/app/coaches", rejected: null } as const;
const ICON = { workout: Barbell, autoClosed: ArrowUUpLeft, weighIn: Scales, coach: ClipboardText, rejected: WarningCircle } as const;
function detail(n: Notice): string {
  if (n.kind === "workout") return n.left === 0 ? t.workout.done : n.left === 1 ? t.workout.one : interpolate(t.workout.body, { n: n.left });
  if (n.kind === "coach") return interpolate(t.coach.body, { name: n.name ?? es.coaching.noName, date: formatDate(n.date) });
  if (n.kind === "rejected") return n.errorId ? `${t.rejected.body} ${interpolate(t.rejected.code, { id: n.errorId })}` : t.rejected.body;
  return t[n.kind].body;
}
const mark = async (notices: Notice[], as: "read" | "gone") => markNotices(await getDb(), notices.map((n) => n.id), as);

/** La campana de la navegación y su hoja (REQ-NOTICE-1 y 3). */
export function Notices({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const notices = useLive((db) => loadNotices(db), []) ?? [];
  const unread = notices.filter((n) => !n.read);
  const read = notices.filter((n) => n.read);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className={`${className} text-text-muted hover:text-text`}>
        <span className="relative">
          <Bell size={24} weight="light" aria-hidden />
          {unread.length > 0 && <span className="absolute top-0 right-0 size-8 rounded-full bg-accent" />}
        </span>
        <span className="medium:max-expanded:sr-only">{t.title}</span>
        {unread.length > 0 && <span className="sr-only">, {interpolate(t.count, { n: unread.length })}</span>}
      </button>
      {open && (
        <Sheet title={t.title} onClose={() => setOpen(false)}>
          {notices.length === 0 && <p className="pb-16 text-text-muted">{t.none}</p>}
          <List title={t.unread} notices={unread} onOpen={() => setOpen(false)} />
          <List title={t.read} notices={read} onOpen={() => setOpen(false)} />
          {notices.length > 0 && (
            <div className="flex flex-wrap gap-8">
              {unread.length > 0 && <Button variant="secondary" onClick={() => void mark(unread, "read")}>{t.readAll}</Button>}
              {read.length > 0 && <Button variant="ghost" onClick={() => void mark(read, "gone")}>{t.removeRead}</Button>}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}

function List({ title, notices, onOpen }: { title: string; notices: Notice[]; onOpen: () => void }) {
  if (notices.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col">
      <h3 className="pb-4 text-label text-text-muted">{title}</h3>
      <ul className="flex flex-col">
        {notices.map((n) => {
          const Icon = ICON[n.kind];
          const href = HREF[n.kind];
          const row = "flex min-h-[64px] min-w-0 flex-1 items-center gap-12 py-8 text-left";
          const content = (
            <>
              <span className="relative flex size-32 shrink-0 items-center justify-center rounded-full bg-surface-2"><Icon size={20} weight="light" aria-hidden />{!n.read && <span className="absolute top-0 right-0 size-8 rounded-full bg-accent" />}</span>
              <span className="flex min-w-0 flex-col"><span className={n.read ? "text-text-muted" : ""}>{t[n.kind].title}</span><span className="text-label font-normal text-text-muted">{detail(n)}</span></span>
            </>
          );
          return (
            <li key={n.id} className="flex items-center gap-8 border-t border-border">
              {href
                ? <Link href={href} onClick={() => { void mark([n], "read"); onOpen(); }} className={row}>{content}</Link>
                : <button type="button" onClick={() => void mark([n], "read")} className={row}>{content}</button>}
              <IconButton label={interpolate(t.remove, { title: t[n.kind].title })} className="-mr-12 text-text-muted!" onClick={() => void mark([n], "gone")}><Trash size={20} aria-hidden /></IconButton>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
