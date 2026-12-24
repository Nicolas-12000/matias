// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { showEmail } from "@/lib/contact";

/** El correo se escribe solo cuando alguien lo pide. */
export function ContactEmail({ hidden }: { hidden: string }) {
  const [email, setEmail] = useState<string | null>(null);
  return (
    <div aria-live="polite">
      {email === null
        ? <Button variant="secondary" onClick={() => setEmail(showEmail(hidden))}>{es.privacy.showEmail}</Button>
        : <a href={`mailto:${email}`} className="inline-flex min-h-touch items-center text-accent underline underline-offset-4 select-all">{email}</a>}
    </div>
  );
}
