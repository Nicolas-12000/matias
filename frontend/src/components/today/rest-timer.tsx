// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Rest } from "@/lib/rest";
import { canAskRestNotice } from "@/lib/rest-notice";
import { restClock, shownRest } from "@/lib/workout-text";

const t = es.today.rest;
/** Quien vuelve mucho después ya no está descansando. */
const STALE_MS = 600_000;

/** La barra baja con una animación del navegador: fluida y sin redibujar nada. Al volver a la app se pone al día, porque el teléfono pudo pausarla. */
function Drain({ until, seconds }: Pick<Rest, "until" | "seconds">) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const back = () => { if (!document.hidden) setNow(Date.now()); };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, []);
  const total = seconds * 1000;
  return (
    <div aria-hidden className="h-4 overflow-hidden rounded-full bg-surface-2">
      <div key={now} className="rest-drain h-full origin-left bg-accent" style={{ animationDuration: `${total}ms`, animationDelay: `${Math.min(0, until - now - total)}ms` }} />
    </div>
  );
}

/** Cuenta el descanso desde la hora de la serie: cerrar la app no lo reinicia. Nunca bloquea (REQ-REST). */
export function RestTimer({ rest: { until, seconds }, onSkip }: { rest: Rest; onSkip: () => void }) {
  const [left, setLeft] = useState(() => shownRest(until - Date.now()));
  const [asking, setAsking] = useState(canAskRestNotice);
  const over = left <= 0;
  useEffect(() => {
    if (over) return;
    const timer = setInterval(() => {
      const next = shownRest(until - Date.now());
      if (next <= 0) navigator.vibrate?.([200, 100, 200]);
      setLeft(next);
    }, 100);
    return () => clearInterval(timer);
  }, [until, over]);
  if (left < -STALE_MS) return null;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex min-h-touch items-center justify-between gap-12">
        <p role="status" className="flex items-baseline gap-8">
          <span className={over ? "font-medium text-success" : "text-label text-text-muted"}>{over ? t.over : t.title}</span>
          {/* Fuera del anuncio: un lector de pantalla no debe leer cada segundo. */}
          {over ? <span className="text-label font-normal text-text-muted">{t.next}</span> : <span role="timer" aria-live="off" className="text-title-2 tabular-nums">{restClock(Math.min(left, seconds * 1000))}</span>}
        </p>
        {!over && <Button variant="ghost" className="-mr-12 px-12!" aria-label={t.label} onClick={onSkip}>{t.skip}</Button>}
      </div>
      {!over && <Drain key={until} until={until} seconds={seconds} />}
      {!over && asking && <Button variant="ghost" className="-ml-12 self-start px-12!" onClick={() => void Notification.requestPermission().then(() => setAsking(canAskRestNotice()))}>{t.notify}</Button>}
    </div>
  );
}
