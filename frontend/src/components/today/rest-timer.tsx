// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Rest } from "@/lib/rest";
import { canAskRestNotice, clearRestNotice, handOverRest, notifyRestOver } from "@/lib/rest-notice";
import { clockText } from "@/lib/workout-text";

const t = es.today.rest;
/** Quien vuelve mucho después ya no está descansando. */
const STALE_SECONDS = 600;

/** Cuenta el descanso desde la hora de la serie: cerrar la app no lo reinicia. Nunca bloquea (REQ-REST). */
export function RestTimer({ rest: { until, seconds }, onSkip }: { rest: Rest; onSkip: () => void }) {
  const [left, setLeft] = useState(() => Math.ceil((until - Date.now()) / 1000));
  const [asking, setAsking] = useState(canAskRestNotice);
  const over = left <= 0;
  useEffect(() => {
    const change = () => {
      void handOverRest(document.hidden ? until : null).catch(() => undefined);
      if (!document.hidden) void clearRestNotice();
    };
    change();
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [until]);
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => {
      const next = Math.ceil((until - Date.now()) / 1000);
      if (next <= 0) { navigator.vibrate?.([200, 100, 200]); void notifyRestOver().catch(() => undefined); }
      setLeft(next);
    }, 250);
    return () => clearInterval(timer);
  }, [until, over]);
  if (left < -STALE_SECONDS) return null;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex min-h-touch items-center justify-between gap-12">
        <p role="status" className="flex items-baseline gap-8">
          <span className={over ? "font-medium text-success" : "text-label text-text-muted"}>{over ? t.over : t.title}</span>
          {/* Fuera del anuncio: un lector de pantalla no debe leer cada segundo. */}
          {over ? <span className="text-label font-normal text-text-muted">{t.next}</span> : <span role="timer" aria-live="off" className="text-title-2 tabular-nums">{clockText(Math.min(left, seconds))}</span>}
        </p>
        {!over && <Button variant="ghost" className="-mr-12 px-12!" aria-label={t.label} onClick={onSkip}>{t.skip}</Button>}
      </div>
      {!over && <div aria-hidden className="h-4 overflow-hidden rounded-full bg-surface-2"><div className="h-full origin-left bg-accent" style={{ transform: `scaleX(${Math.min(1, left / seconds)})` }} /></div>}
      {!over && asking && <Button variant="ghost" className="-ml-12 self-start px-12!" onClick={() => void Notification.requestPermission().then(() => setAsking(canAskRestNotice()))}>{t.notify}</Button>}
    </div>
  );
}
