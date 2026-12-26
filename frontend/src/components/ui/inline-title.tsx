// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { useState } from "react";

/** Título que se edita donde se lee. Guarda al salir del campo; vacío vuelve al anterior si es obligatorio. */
export function InlineTitle({ label, value, placeholder, required = false, maxLength = 200, className = "", onSave }: {
  label: string; value: string; placeholder?: string; required?: boolean; maxLength?: number; className?: string; onSave: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    const next = draft?.trim();
    setDraft(null);
    if (next !== undefined && next !== value && (next || !required)) onSave(next);
  };
  return (
    <input
      aria-label={label} value={draft ?? value} placeholder={placeholder} maxLength={maxLength} autoComplete="off" enterKeyHint="done"
      onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={`-mx-8 min-h-touch w-full min-w-0 rounded-field border border-transparent bg-transparent px-8 font-serif placeholder:text-text-muted hover:border-border focus:border-border focus:bg-surface ${className}`}
    />
  );
}
