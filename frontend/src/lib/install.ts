// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { useEffect, useSyncExternalStore } from "react";

type InstallEvent = Event & { prompt: () => Promise<unknown> };

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const setOffer = (next: InstallEvent | null) => { offer = next; listeners.forEach((notify) => notify()); };

if (typeof window !== "undefined") {
  // El navegador lo ofrece una vez por página, a veces antes de que se pinte el botón: por eso se escucha aquí.
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); setOffer(event as InstallEvent); });
  window.addEventListener("appinstalled", () => setOffer(null));
}

/** Va delante del que pone Next, porque el navegador usa el primero; cambiar el de Next no sirve, React lo repone (REQ-SITE-8). */
export function useSamsungManifest(): void {
  useEffect(() => {
    if (!/SamsungBrowser/.test(navigator.userAgent) || document.querySelector('link[href="/samsung.webmanifest"]')) return;
    document.head.prepend(Object.assign(document.createElement("link"), { rel: "manifest", href: "/samsung.webmanifest" }));
  }, []);
}

const subscribe = (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify); }; };

/** "PROMPT": el navegador puede instalarla; "STEPS": iPhone y iPad, solo a mano; null: ya instalada o sin forma de hacerlo. */
function readInstall(): "PROMPT" | "STEPS" | null {
  if (matchMedia("(display-mode: standalone)").matches) return null;
  if (offer) return "PROMPT";
  // Solo Safari de iPhone y iPad tiene `standalone`; vale true dentro de la app instalada.
  return (navigator as { standalone?: boolean }).standalone === false ? "STEPS" : null;
}

export function useInstall() {
  useSamsungManifest();
  return useSyncExternalStore(subscribe, readInstall, () => null);
}

/** El aviso del navegador sirve una sola vez: si la persona dice que no, el navegador decide cuándo ofrecerlo de nuevo. */
export async function promptInstall(): Promise<void> {
  const event = offer;
  setOffer(null);
  await event?.prompt();
}
