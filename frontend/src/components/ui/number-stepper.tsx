// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Minus } from "@phosphor-icons/react/dist/ssr/Minus";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";

const HOLD_DELAY_MS = 400;
const HOLD_EVERY_MS = 90;

function HoldButton({ label, onStep, children }: { label: string; onStep: () => void; children: ReactNode }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const step = useRef(onStep);
  useEffect(() => { step.current = onStep; });
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const repeat = (delay: number) => {
    timer.current = setTimeout(() => { step.current(); repeat(HOLD_EVERY_MS); }, delay);
  };
  const start = (e: PointerEvent) => {
    if (e.button !== 0) return;
    stop();
    step.current();
    repeat(HOLD_DELAY_MS);
  };
  return (
    <button
      type="button" aria-label={label}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      // `detail` es 0 cuando el clic viene del teclado o del lector de pantalla: el puntero ya contó el suyo.
      onClick={(e) => e.detail === 0 && step.current()}
      className="flex size-64 shrink-0 touch-none items-center justify-center rounded-card bg-surface-2 text-text select-none active:opacity-70"
    >
      {children}
    </button>
  );
}

/** Número grande con − y +. Guarda texto: así se puede borrar y escribir sin que el campo pelee. */
export function NumberStepper({ label, unit, text, error, onText, onStep }: {
  label: string; unit?: string; text: string; error?: string | null; onText: (text: string) => void; onStep: (value: number, direction: 1 | -1) => number;
}) {
  const id = useId();
  const move = (direction: 1 | -1) => onText(formatNumber(onStep(parseNumber(text) ?? 0, direction)));
  return (
    <div className="flex flex-col gap-4">
      <label htmlFor={id} className="text-center text-label text-text-muted">{label}{unit && ` (${unit})`}</label>
      <div className="flex items-center gap-12">
        <HoldButton label={interpolate(es.today.sheet.less, { label: label.toLowerCase() })} onStep={() => move(-1)}><Minus size={24} /></HoldButton>
        <input
          id={id} value={text} inputMode="decimal" autoComplete="off" enterKeyHint="done"
          aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => onText(e.target.value)} onFocus={(e) => e.target.select()}
          className="h-64 w-full min-w-0 rounded-field bg-transparent text-center text-metric text-text"
        />
        <HoldButton label={interpolate(es.today.sheet.more, { label: label.toLowerCase() })} onStep={() => move(1)}><Plus size={24} /></HoldButton>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-center text-label text-danger">{error}</p>}
    </div>
  );
}
