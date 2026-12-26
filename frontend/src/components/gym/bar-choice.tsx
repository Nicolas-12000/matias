// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { validateBarWeight, type WeightUnit } from "@matias/engine";
import { es } from "@matias/i18n";
import { ToggleChip } from "@/components/ui/choice";
import { BAR_OPTIONS, barName } from "@/lib/bars";
import { AddValue } from "./add-value";

const heaviestFirst = (bars: number[]) => [...new Set(bars)].sort((a, b) => b - a);

/** Elegir la barra de un ejercicio entre las del gimnasio; sin marcar ninguna, entre las típicas. */
export function BarChoice({ unit, bars, value, onChange }: { unit: WeightUnit; bars: number[]; value: number; onChange: (bar: number) => void }) {
  return (
    <div className="flex flex-wrap gap-8">
      {heaviestFirst([...(bars.length > 0 ? bars : BAR_OPTIONS[unit]), value]).map((bar) => (
        <ToggleChip key={bar} label={barName(bar, unit)} pressed={bar === value} onToggle={() => onChange(bar)} />
      ))}
      <AddValue label={es.gym.otherBar} validate={validateBarWeight} onAdd={onChange} />
    </div>
  );
}

/** Las barras que hay en el gimnasio: se marcan como los discos. */
export function BarsOwned({ unit, bars, onToggle }: { unit: WeightUnit; bars: number[]; onToggle: (bar: number) => void }) {
  return (
    <div className="flex flex-wrap gap-8">
      {heaviestFirst([...BAR_OPTIONS[unit], ...bars]).map((bar) => (
        <ToggleChip key={bar} label={barName(bar, unit)} pressed={bars.includes(bar)} onToggle={() => onToggle(bar)} />
      ))}
      <AddValue label={es.gym.otherBar} validate={validateBarWeight} onAdd={(bar) => { if (!bars.includes(bar)) onToggle(bar); }} />
    </div>
  );
}
