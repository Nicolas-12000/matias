// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { Muscle } from "@matias/engine";
import { es, formatNumber } from "@matias/i18n";

export type MuscleSets = { muscle: Muscle; sets: number };
export type Bar = { id: string; label: string; value: number; onOpen?: () => void };

/** El número va al lado: la barra solo compara. Lo que está en cero también se ve: ahí falta trabajo. */
export function Bars({ rows, unit, fill = false }: {
  rows: Bar[]; unit: string;
  /** Las filas se reparten el alto que haya y los nombres largos tienen más lugar. */
  fill?: boolean;
}) {
  const most = Math.max(1, ...rows.map((r) => r.value));
  const line = `grid w-full items-center gap-12 text-left text-label ${fill ? "grid-cols-[minmax(96px,2fr)_minmax(0,5fr)_auto]" : "grid-cols-[96px_minmax(0,1fr)_auto]"}`;
  return (
    <ul className={`flex flex-col ${fill ? "flex-1" : rows.length > 8 ? "gap-8" : "gap-12"}`}>
      {rows.map(({ id, label, value, onOpen }) => {
        const content = (
          <>
            <span className={value > 0 ? "" : "text-text-muted"}>{label}</span>
            <span aria-hidden className={`rounded-r-[4px] bg-surface-2 ${fill ? "h-12" : "h-8"}`}><span className="block h-full rounded-r-[4px] bg-data transition-[width] duration-[200ms]" style={{ width: `${(value / most) * 100}%` }} /></span>
            <span className={`text-right ${fill ? "min-w-[36px]" : "min-w-[24px]"} text-text-muted`}>{formatNumber(value)}<span className="sr-only"> {unit}</span></span>
          </>
        );
        return (
          <li key={id} className={fill ? "flex max-h-[96px] min-h-touch flex-[1_0_auto]" : ""}>
            {onOpen ? <button type="button" onClick={onOpen} className={line}>{content}</button> : <div className={line}>{content}</div>}
          </li>
        );
      })}
    </ul>
  );
}

/** Series por músculo, de más a menos. */
export const MuscleBars = ({ muscles, fill }: { muscles: MuscleSets[]; fill?: boolean }) => (
  <Bars fill={fill} rows={muscles.map(({ muscle, sets }) => ({ id: muscle, label: es.routines.muscles[muscle], value: sets }))} unit={es.progress.muscles.unit} />
);
