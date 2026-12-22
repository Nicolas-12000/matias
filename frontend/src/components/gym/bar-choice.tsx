// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { validateBarWeight, type WeightUnit } from "@matias/engine";
import { es } from "@matias/i18n";
import { ToggleChip } from "@/components/ui/choice";
import { BAR_OPTIONS, barName } from "@/lib/gym-data";
import { AddValue } from "./add-value";

/** Elegir una barra: la habitual del gimnasio o la de un ejercicio. */
export function BarChoice({ unit, value, onChange }: { unit: WeightUnit; value: number; onChange: (bar: number) => void }) {
  return (
    <div className="flex flex-wrap gap-8">
      {[...new Set([...BAR_OPTIONS[unit], value])].sort((a, b) => b - a).map((bar) => (
        <ToggleChip key={bar} label={barName(bar, unit)} pressed={bar === value} onToggle={() => onChange(bar)} />
      ))}
      <AddValue label={es.gym.otherBar} validate={validateBarWeight} onAdd={onChange} />
    </div>
  );
}
