// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/** Red única para escrituras que fallan (sin espacio, base cerrada): nunca se pierde algo en silencio. */
export function SaveErrorNotice() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const show = () => setFailed(true);
    window.addEventListener("unhandledrejection", show);
    return () => window.removeEventListener("unhandledrejection", show);
  }, []);
  if (!failed) return null;
  return (
    <div role="alert" className="mb-16 flex items-center justify-between gap-16 rounded-card border border-danger bg-surface py-8 pl-16 text-danger">
      <p>{es.app.saveFailed}</p>
      <Button variant="ghost" onClick={() => setFailed(false)}>{es.app.close}</Button>
    </div>
  );
}
