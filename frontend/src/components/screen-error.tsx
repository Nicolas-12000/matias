// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { MatiasAtTheDoor } from "@/components/ui/matias";

const t = es.crash;
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const supportCode = () => `MAT-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (byte) => CROCKFORD[byte % 32]).join("")}`;

/** Si una pantalla se rompe: calma, un código y dos salidas. Lo técnico va a la consola (REQ-ERROR). */
export function ScreenError({ error, reset }: { error: Error; reset: () => void }) {
  const [code] = useState(supportCode);
  useEffect(() => { console.error(code, error); }, [code, error]);
  return (
    <section role="alert" className="mx-auto flex max-w-[480px] flex-1 flex-col items-center justify-center gap-24 py-32 text-center">
      <MatiasAtTheDoor />
      <div className="flex flex-col gap-8">
        <h1 className="text-title-1">{t.title}</h1>
        <p className="text-text-muted">{t.body}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-12">
        <Button onClick={reset}>{t.retry}</Button>
        {/* Recarga completa: lo que haya quedado mal en memoria no la acompaña. */}
        <a href="/app" className="inline-flex min-h-touch items-center rounded-card border border-border px-24 text-label">{t.home}</a>
      </div>
      <p className="text-label font-normal text-text-muted tabular-nums select-all">{interpolate(t.code, { id: code })}</p>
    </section>
  );
}
