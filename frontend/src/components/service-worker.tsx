// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
// Se escucha desde cualquier pantalla: el navegador ofrece instalar una sola vez.
import { useSamsungManifest } from "@/lib/install";

const t = es.app.update;

/** Deja la app lista para abrir sin señal. Una versión nueva nunca recarga sola: podría cortar un entreno. */
export function ServiceWorker() {
  const [waiting, setWaiting] = useState<globalThis.ServiceWorker | null>(null);
  useSamsungManifest();
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then((registration) => {
      const offer = (worker: globalThis.ServiceWorker | null) => { if (worker && navigator.serviceWorker.controller) setWaiting(worker); };
      offer(registration.waiting);
      registration.addEventListener("updatefound", () => {
        const next = registration.installing;
        next?.addEventListener("statechange", () => { if (next.state === "installed") offer(next); });
      });
    }).catch(() => { /* sin service worker (modo privado) la app funciona igual, solo que con red */ });
  }, []);
  if (!waiting) return null;
  const update = () => {
    navigator.serviceWorker.addEventListener("controllerchange", () => location.reload(), { once: true });
    waiting.postMessage({ type: "SKIP_WAITING" });
  };
  return (
    <div role="status" className="fixed inset-x-margin bottom-[calc(72px+env(safe-area-inset-bottom))] medium:bottom-24 z-20 mx-auto flex max-w-[480px] items-center gap-8 rounded-card border border-border bg-surface py-4 pr-4 pl-16 expanded:right-margin expanded:bottom-24 expanded:left-auto">
      <p className="mr-auto text-label">{t.text}</p>
      <Button variant="ghost" className="px-12!" onClick={() => setWaiting(null)}>{t.later}</Button>
      <Button onClick={update}>{t.action}</Button>
    </div>
  );
}
