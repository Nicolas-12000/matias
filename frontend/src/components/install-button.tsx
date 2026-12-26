// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { DownloadSimple } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { es } from "@matias/i18n";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { promptInstall, useInstall } from "@/lib/install";

const t = es.profile.install;

/** Instala la app (REQ-SITE-6). No se pinta si ya está instalada o si el navegador no deja. */
export function InstallButton({ label = t.title }: { label?: string }) {
  const install = useInstall();
  const [steps, setSteps] = useState(false);
  if (!install) return null;
  return (
    <>
      <Button variant="secondary" aria-label={t.title} onClick={() => (install === "PROMPT" ? void promptInstall() : setSteps(true))}><DownloadSimple size={20} aria-hidden />{label}</Button>
      {steps && (
        <Sheet title={t.title} onClose={() => setSteps(false)}>
          <ol className="flex list-decimal flex-col gap-12 pl-24">{t.steps.map((step) => <li key={step}>{step}</li>)}</ol>
          <p className="text-label font-normal text-text-muted">{t.keep}</p>
        </Sheet>
      )}
    </>
  );
}
