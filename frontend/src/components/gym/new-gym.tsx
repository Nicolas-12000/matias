// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { createGym, sameName } from "@/lib/gym-data";
import { useBusy } from "@/lib/use-busy";

const t = es.gym;

export function NewGym({ names, onClose }: { names: string[]; onClose: () => void }) {
  const [name, setName] = useState("");
  const [busy, run] = useBusy();
  const id = useId();
  const taken = names.some((n) => sameName(n, name));
  const submit = () => {
    if (busy || !name.trim() || taken) return;
    void run(async () => { await createGym(await getDb(), name.trim()); onClose(); });
  };
  return (
    <Sheet title={t.newGym} onClose={onClose}>
      <form className="flex flex-col gap-16" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <p className="text-text-muted">{t.newGymHelp}</p>
        <div className="flex flex-col gap-4">
          <label htmlFor={id} className="text-label text-text-muted">{t.newGymName}</label>
          <input id={id} value={name} maxLength={60} autoComplete="off" aria-invalid={taken || undefined} aria-describedby={taken ? `${id}-error` : undefined} onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field bg-surface-2 px-12" />
          {taken && <p id={`${id}-error`} role="alert" className="text-label text-danger">{t.sameName}</p>}
        </div>
        <Button type="submit" busy={busy} disabled={!name.trim() || taken}>{t.create}</Button>
      </form>
    </Sheet>
  );
}
