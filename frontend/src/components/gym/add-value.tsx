// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import type { ProfileValidation } from "@matias/engine";
import { es, parseNumber } from "@matias/i18n";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";

const t = es.gym;

/** «+ Otro»: se abre como campo en el mismo lugar y explica qué valor sirve. */
export function AddValue({ label, validate, onAdd }: { label: string; validate: (value: number) => ProfileValidation; onAdd: (value: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  if (text === null) return <Button variant="ghost" className="px-12!" onClick={() => setText("")}><Plus size={16} aria-hidden />{label}</Button>;

  const submit = () => {
    const value = parseNumber(text) ?? Number.NaN;
    const result = validate(value);
    if (!result.ok) { setError(t.errors[result.code as keyof typeof t.errors]); return; }
    onAdd(value);
    setText(null);
  };
  return (
    <form className="flex w-full flex-col gap-8" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label htmlFor={id} className="text-label text-text-muted">{label}</label>
      <div className="flex max-w-[320px] gap-8">
        <input
          id={id} autoFocus inputMode="decimal" autoComplete="off" value={text} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => { setText(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === "Escape") { setText(null); setError(null); } }}
          className="min-h-touch w-full min-w-0 rounded-field border border-border bg-surface px-12"
        />
        <Button type="submit" variant="secondary">{t.add}</Button>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="text-label text-danger">{error}</p>}
    </form>
  );
}
