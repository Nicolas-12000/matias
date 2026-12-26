// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { useState } from "react";
import { AuthError } from "@/lib/auth/provider";
import { DEFAULT_TIME, PushServiceError, type DailyReminder } from "@/lib/daily-reminder";
import { getDb } from "@/lib/db";
import { useBusy } from "@/lib/use-busy";

const t = es.push;
const clock = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit" });
// El servidor revisa cada hora: no se ofrecen minutos que no cumpliría.
const HOURS = Array.from({ length: 24 }, (_, h) => ({ value: `${String(h).padStart(2, "0")}:00`, label: clock.format(new Date(2026, 0, 1, h)) }));
const explain = (cause: unknown): string => {
  if (cause instanceof PushServiceError) return "brave" in navigator ? t.brave : t.noService;
  if (!(cause instanceof AuthError)) return es.account.errors.UNKNOWN;
  const text = es.account.errors[cause.code];
  return cause.errorId ? `${text} ${interpolate(es.app.notices.rejected.code, { id: cause.errorId })}` : text;
};
const push = () => import("@/lib/auth/push");

/** El aviso de cada mañana en este dispositivo (REQ-PUSH-5). Necesita conexión: nunca queda a medias en una cola. */
export function DailyReminderSetting({ reminder }: { reminder: DailyReminder | null }) {
  const [busy, run] = useBusy();
  const [problem, setProblem] = useState<string | null>(null);
  const supported = "PushManager" in window && "Notification" in window && "serviceWorker" in navigator;
  const act = (action: () => Promise<void>) => void run(async () => {
    setProblem(null);
    try { await action(); } catch (cause) { setProblem(explain(cause)); }
  });
  const toggle = () => {
    const key = newId();
    act(async () => {
      if (reminder) return (await push()).turnOff(await getDb(), reminder);
      // El permiso va primero: Safari solo lo muestra pegado al toque.
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return setProblem(permission === "denied" ? t.denied : t.dismissed);
      await (await push()).turnOn(await getDb(), DEFAULT_TIME, key);
    });
  };
  return (
    <div className="flex flex-col gap-12 border-t border-border py-12">
      <label className="flex min-h-touch items-center justify-between gap-16">
        <span className="flex min-w-0 flex-col"><span>{t.title}</span><span className="text-label font-normal text-text-muted">{supported ? t.detail : t.unsupported}</span></span>
        {supported && <input type="checkbox" className="size-24 shrink-0" checked={reminder !== null} aria-disabled={busy || undefined} onChange={toggle} />}
      </label>
      {reminder && (
        <label className="flex items-center justify-between gap-16">
          <span>{t.time}</span>
          <select value={reminder.localTime} aria-disabled={busy || undefined} onChange={(e) => { const time = e.target.value; act(async () => (await push()).changeTime(await getDb(), reminder, time)); }} className="min-h-touch rounded-field border border-border bg-surface px-12 text-label">
            {HOURS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {problem && <p role="alert" className="text-label font-normal text-danger">{problem}</p>}
    </div>
  );
}
