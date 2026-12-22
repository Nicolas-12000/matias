// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { Minus } from "@phosphor-icons/react/dist/ssr/Minus";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { IconButton } from "./button";

/** Entero corto con − y +. Al llegar al límite el botón se apaga: un valor inválido no se puede escribir. */
export function MiniStepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  const lower = label.toLowerCase();
  return (
    <div role="group" aria-label={label} className="flex min-h-[56px] items-center justify-between gap-12">
      <span>{label}</span>
      <div className="flex items-center rounded-card bg-surface-2">
        <IconButton label={interpolate(es.routines.fewer, { label: lower })} disabled={value - step < min} onClick={() => onChange(value - step)}><Minus size={16} /></IconButton>
        <output aria-live="polite" className="min-w-[40px] text-center text-body">{value}</output>
        <IconButton label={interpolate(es.routines.more, { label: lower })} disabled={value + step > max} onClick={() => onChange(value + step)}><Plus size={16} /></IconButton>
      </div>
    </div>
  );
}
