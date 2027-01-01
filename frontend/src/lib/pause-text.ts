// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import type { Period } from "./profile-data";
import { formatDate } from "./workout-text";

const t = es.progress.consistency;
type Week = { week: { done: number; planned: number }; excused: number };

/** Cómo va la semana. Sin pausas usa la frase de cada pantalla; con pausas dice cuántos días salieron de la meta. */
export function weekText(plain: string, { week, excused }: Week): string {
  const { done, planned } = week;
  if (excused === 0) return interpolate(plain, { done, planned });
  if (planned === 0) return t.pausedWeek;
  return interpolate(excused === 1 ? t.onePausedDay : t.pausedDays, { week: interpolate(es.progress.tiles.of, { done, planned }), n: excused });
}

/** La misma semana en una cifra corta. */
export const weekFigure = ({ week, excused }: Week): string =>
  excused > 0 && week.planned === 0 ? t.pausedDay : interpolate(es.progress.tiles.of, { done: week.done, planned: week.planned });

export const periodText = ({ startsOn, endsOn }: Period): string =>
  startsOn === endsOn ? interpolate(es.profile.period.day, { from: formatDate(startsOn) }) : interpolate(es.profile.period.span, { from: formatDate(startsOn), to: formatDate(endsOn) });
