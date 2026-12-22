// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { createGym } from "@/lib/gym-data";
import { useBusy } from "@/lib/use-busy";

const t = es.gym;

export function NewGym({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [busy, run] = useBusy();
  const id = useId();
  const submit = () => {
    if (busy || !name.trim()) return;
    void run(async () => { await createGym(await getDb(), name.trim()); onClose(); });
  };
  return (
    <Sheet title={t.newGym} onClose={onClose}>
      <form className="flex flex-col gap-16" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <p className="text-text-muted">{t.newGymHelp}</p>
        <div className="flex flex-col gap-4">
          <label htmlFor={id} className="text-label text-text-muted">{t.newGymName}</label>
          <input id={id} value={name} maxLength={200} autoComplete="off" onChange={(e) => setName(e.target.value)} className="min-h-touch rounded-field bg-surface-2 px-12" />
        </div>
        <Button type="submit" busy={busy} disabled={!name.trim()}>{t.create}</Button>
      </form>
    </Sheet>
  );
}
