// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { showEmail } from "@/lib/contact";

/** Un toque copia el correo. Solo se escribe en la página si el navegador no deja copiar, para copiarlo a mano. */
export function ContactEmail({ hidden }: { hidden: string }) {
  const [result, setResult] = useState<{ copied: true } | { email: string } | null>(null);
  const copy = () => {
    const email = showEmail(hidden);
    // Sin https o sin permiso no hay portapapeles.
    Promise.resolve().then(() => navigator.clipboard.writeText(email)).then(() => setResult({ copied: true }), () => setResult({ email }));
  };
  return (
    <div className="flex flex-wrap items-center gap-12">
      <Button variant="secondary" onClick={copy}>{es.privacy.copyEmail}</Button>
      <p aria-live="polite" className="text-label text-text-muted">
        {result && ("copied" in result ? es.privacy.emailCopied : <span className="select-all">{result.email}</span>)}
      </p>
    </div>
  );
}
