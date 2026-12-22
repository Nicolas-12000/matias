// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { es } from "@matias/i18n";

const t = es.site.week;
/** Cuatro entrenos por semana, no siempre los mismos días. */
const WEEKS = [[1, 2, 4, 5], [1, 3, 4, 6], [1, 2, 4, 5], [2, 3, 5, 6]];

export function WeekGrid() {
  return (
    <figure className="flex w-full flex-col gap-16">
      <div role="img" aria-label={t.label} className="grid grid-cols-7 gap-4 medium:gap-8">
        {es.app.daysShort.map((day) => <span key={day} className="text-center text-label text-text-muted">{day}</span>)}
        {WEEKS.flatMap((week, w) => es.app.daysShort.map((day, i) => (week.includes(i + 1)
          ? <span key={`${w}${day}`} className="flex aspect-square items-center justify-center rounded-field bg-accent text-accent-contrast"><Check size={16} weight="bold" /></span>
          : <span key={`${w}${day}`} className="rest-hatch aspect-square rounded-field border border-border" />)))}
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-16 gap-y-8 text-label text-text-muted">
        <span className="mr-auto text-text">{t.result}</span>
        <span className="inline-flex items-center gap-8"><span className="size-12 rounded-field bg-accent" />{t.done}</span>
        <span className="inline-flex items-center gap-8"><span className="rest-hatch size-12 rounded-field border border-border" />{t.rest}</span>
      </figcaption>
    </figure>
  );
}
