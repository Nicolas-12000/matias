// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Muscle } from "@matias/engine";
import { es, formatNumber } from "@matias/i18n";

export type MuscleSets = { muscle: Muscle; sets: number };

/** Series por músculo, de más a menos. El número va al lado: la barra solo compara. */
export function MuscleBars({ muscles }: { muscles: MuscleSets[] }) {
  const most = Math.max(...muscles.map((m) => m.sets));
  return (
    <ul className="flex flex-col gap-12">
      {muscles.map(({ muscle, sets }) => (
        <li key={muscle} className="grid grid-cols-[96px_minmax(0,1fr)_auto] items-center gap-12 text-label">
          <span>{es.routines.muscles[muscle]}</span>
          <span aria-hidden className="h-8 rounded-r-[4px] bg-surface-2"><span className="block h-full rounded-r-[4px] bg-accent transition-[width] duration-[200ms]" style={{ width: `${(sets / most) * 100}%` }} /></span>
          <span className="min-w-[24px] text-right text-text-muted">{formatNumber(sets)}<span className="sr-only"> {es.progress.muscles.unit}</span></span>
        </li>
      ))}
    </ul>
  );
}
