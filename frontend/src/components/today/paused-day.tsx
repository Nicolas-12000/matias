// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getDb } from "@/lib/db";
import { resumeDay, savePeriod } from "@/lib/profile-data";
import type { TodayData } from "@/lib/today-data";
import { useBusy } from "@/lib/use-busy";
import { dayOfWeek, localDate } from "@/lib/workout-text";

const t = es.today.pausedDay;

export const isPausedToday = ({ day, session, pausedDays }: TodayData): boolean =>
  !session && day !== null && day.dayOfWeek === dayOfWeek() && pausedDays.includes(day.dayOfWeek);

/** Solo en el entreno de hoy, antes de empezarlo. */
const canSkip = ({ day, session, pausedDays, trainedDays }: TodayData): boolean =>
  !session && day?.kind === "WORKOUT" && day.dayOfWeek === dayOfWeek() && !pausedDays.includes(day.dayOfWeek) && !trainedDays.includes(day.dayOfWeek);

export function SkipToday({ data, onSkipped }: { data: TodayData; onSkipped: () => void }) {
  const [busy, run] = useBusy();
  if (!canSkip(data)) return null;
  const skip = async () => {
    const today = localDate();
    await savePeriod(await getDb(), "pausePeriod", { id: newId(), startsOn: today, endsOn: today });
    onSkipped();
    window.scrollTo({ top: 0 });
  };
  return <Button variant="ghost" busy={busy} className="self-center" onClick={() => void run(skip)}>{t.skip}</Button>;
}

/** Un solo botón saca hoy de la pausa: entrenar y dejar el día en pausa se contradicen. */
export function PausedDay({ onList }: { onList: () => void }) {
  const [busy, run] = useBusy();
  return (
    <EmptyState title={t.title} body={interpolate(t.body, { day: es.app.days[dayOfWeek() - 1]!.toLowerCase() })} asleep>
      <Button variant="secondary" busy={busy} onClick={() => void run(async () => resumeDay(await getDb(), localDate()))}>{t.resume}</Button>
      <Button variant="ghost" onClick={onList}>{t.list}</Button>
    </EmptyState>
  );
}
