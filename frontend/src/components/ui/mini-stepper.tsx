// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Minus } from "@phosphor-icons/react/dist/ssr/Minus";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, interpolate } from "@matias/i18n";
import { useState, type KeyboardEvent } from "react";
import { IconButton } from "./button";

/** Entero corto: se escribe o se mueve con − y +. Fuera de los límites no se guarda, y al salir vuelve al más cercano. */
export function MiniStepper({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const lower = label.toLowerCase();
  const commit = (next: number) => {
    const allowed = Math.min(max, Math.max(min, next));
    if (allowed !== value) onChange(allowed);
  };
  const move = (direction: 1 | -1) => { setDraft(null); commit(value + direction * step); };
  const type = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, String(max).length);
    setDraft(digits);
    // Se guarda ya, sin esperar a salir del campo: cerrar la hoja con Escape no pierde lo escrito.
    if (digits && Number(digits) >= min && Number(digits) <= max) commit(Number(digits));
  };
  const leave = () => {
    if (draft) commit(Number(draft));
    setDraft(null);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
    const direction = ({ ArrowUp: 1, ArrowDown: -1 } as const)[e.key as "ArrowUp"];
    if (!direction) return;
    e.preventDefault();
    move(direction);
  };
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-12">
      <span>{label}</span>
      <div className="flex items-center rounded-card bg-surface-2">
        <IconButton label={interpolate(es.routines.fewer, { label: lower })} disabled={value <= min} onClick={() => move(-1)}><Minus size={16} /></IconButton>
        <input
          type="text" inputMode="numeric" autoComplete="off" enterKeyHint="done"
          role="spinbutton" aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}
          value={draft ?? value} onChange={(e) => type(e.target.value)} onFocus={(e) => e.target.select()} onBlur={leave} onKeyDown={onKeyDown}
          className="h-touch w-48 rounded-field bg-transparent text-center text-body text-text"
        />
        <IconButton label={interpolate(es.routines.more, { label: lower })} disabled={value >= max} onClick={() => move(1)}><Plus size={16} /></IconButton>
      </div>
    </div>
  );
}
