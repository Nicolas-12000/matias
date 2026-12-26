// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { useId } from "react";

type Option<T extends string> = { value: T; label: string };

/** Opciones excluyentes. Son radios nativos: flechas del teclado y lector de pantalla sin código extra. */
export function Segmented<T extends string>({ label, options, value, onChange, small = false, compact = false, pairs = false }: {
  label: string; options: ReadonlyArray<Option<T>>; value: T | null; onChange: (value: T) => void; small?: boolean; compact?: boolean;
  /** Dos por fila cuando el espacio es angosto. Quien lo usa pone el `@container`. */
  pairs?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className={`rounded-card bg-surface-2 p-4 ${pairs ? "grid grid-cols-2 @min-[420px]:flex" : "flex"}`}>
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={`flex flex-1 cursor-pointer items-center justify-center rounded-field text-center text-label text-text-muted transition-colors duration-[120ms] hover:text-text has-checked:bg-surface has-checked:text-text has-focus-visible:outline-2 has-focus-visible:outline-focus-ring ${compact ? "min-h-touch px-4" : small ? "min-h-[40px] min-w-[44px] px-8" : "min-h-touch px-12"}`}
        >
          <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

/** Marca o desmarca un valor. El ✓ acompaña al color: el color nunca es la única señal. */
export function ToggleChip({ label, pressed, onToggle }: { label: string; pressed: boolean; onToggle: () => void }) {
  return (
    <button
      type="button" aria-pressed={pressed} onClick={onToggle}
      className={`inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center gap-4 rounded-card border px-12 text-label ${pressed ? "border-accent bg-surface text-text" : "border-border text-text-muted hover:border-text-muted hover:text-text"}`}
    >
      {pressed && <Check size={14} weight="bold" aria-hidden />}
      {label}
    </button>
  );
}
