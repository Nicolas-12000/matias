// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { es, interpolate } from "@matias/i18n";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { GymList } from "@/components/gym/gym-list";
import type { TodayData } from "@/lib/today-data";
import { dayOfWeek } from "@/lib/workout-text";
import { useState } from "react";

const t = es.today;

export function DayPicker({ data, onClose, onPick }: { data: TodayData; onClose: () => void; onPick: (id: string) => void }) {
  const current = data.gymId ?? data.gyms.find((g) => g.isDefault)?.id ?? null;
  const [choosingGym, setChoosingGym] = useState(false);
  if (choosingGym) return <Sheet key="gym" title={es.gym.choose} onClose={onClose}><GymList gyms={data.gyms} current={current} onChosen={() => setChoosingGym(false)} /></Sheet>;
  return (
    <Sheet key="day" title={t.picker.title} onClose={onClose}>
      {data.gyms.length > 1 && (
        <button type="button" onClick={() => setChoosingGym(true)} className="flex min-h-[56px] items-center gap-12 rounded-card border border-border px-16 text-left hover:border-text-muted">
          <span className="text-label font-normal text-text-muted">{t.picker.gym}</span>
          <span className="min-w-0 flex-1 truncate">{data.gyms.find((g) => g.id === current)?.name}</span>
          <CaretDown size={16} aria-hidden />
        </button>
      )}
      <ul className="flex flex-col">
        {data.days.map((d) => (
          <li key={d.id} className="border-t border-border first:border-t-0">
            <button type="button" onClick={() => onPick(d.id)} aria-current={d.id === data.day?.id ? "true" : undefined} className="flex min-h-[56px] w-full items-center gap-12 text-left">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={d.kind === "REST" ? "text-text-muted" : ""}>{d.title || es.app.days[d.dayOfWeek - 1]}</span>
                <span className="text-label font-normal text-text-muted">
                  {d.title && `${es.app.days[d.dayOfWeek - 1]} · `}
                  {d.kind === "REST" ? t.picker.rest : d.exercises === 1 ? t.picker.oneExercise : interpolate(t.picker.exercises, { n: d.exercises })}
                </span>
              </span>
              {d.dayOfWeek === dayOfWeek() && <span className="text-label text-text-muted">{t.picker.planned}</span>}
              {d.id === data.day?.id && <Check size={20} className="text-accent" aria-hidden />}
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

const when = new Intl.DateTimeFormat("es-CO", { weekday: "long", hour: "numeric", minute: "2-digit" });

/** Con un entreno abierto no se empieza otro (AGENTS.md §2, regla 2). */
export function UnfinishedSheet({ title, startedAt, canDiscard, busy, onClose, onFinish, onDiscard }: {
  title: string; startedAt: string; canDiscard: boolean; busy: boolean; onClose: () => void; onFinish: () => void; onDiscard: () => void;
}) {
  return (
    <Sheet title={t.unfinished.title} onClose={onClose}>
      <p>{interpolate(t.unfinished.body, { title, when: when.format(new Date(startedAt)) })}</p>
      <div className="flex flex-col gap-8">
        <Button onClick={onClose}>{t.unfinished.resume}</Button>
        {canDiscard
          ? <Button variant="secondary" busy={busy} onClick={onDiscard}>{t.unfinished.discard}</Button>
          : <Button variant="secondary" busy={busy} onClick={onFinish}>{t.unfinished.finish}</Button>}
      </div>
    </Sheet>
  );
}
