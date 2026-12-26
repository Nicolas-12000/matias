// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { colors } from "@matias/design-tokens";
import { useEffect, useSyncExternalStore } from "react";
import { readTheme, subscribeTheme } from "@/lib/theme";

/** Va de primero en el <head>, porque el navegador usa el primero; cambiar lo que pone Next no sirve, React lo repone. */
function prepend<K extends "meta" | "link">(tag: K, attributes: Partial<HTMLElementTagNameMap[K]>) {
  const element = Object.assign(document.createElement(tag), attributes);
  document.head.prepend(element);
  return element;
}

/** iPhone no arma la pantalla de inicio con el manifest: hay que darle una imagen del tamaño exacto de su pantalla. */
async function addStartupImage() {
  const icon = new Image();
  icon.src = "/brand/icon-512.png";
  await icon.decode();
  const canvas = document.createElement("canvas");
  canvas.width = screen.width * devicePixelRatio;
  canvas.height = screen.height * devicePixelRatio;
  const context = canvas.getContext("2d")!;
  context.fillStyle = colors.dark.surface;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const size = 128 * devicePixelRatio;
  context.drawImage(icon, (canvas.width - size) / 2, (canvas.height - size) / 2, size, size);
  prepend("link", { rel: "apple-touch-startup-image", media: "(orientation: portrait)", href: canvas.toDataURL() });
}

/** Lo que el teléfono pinta alrededor de la app: la barra de arriba y la pantalla de inicio (REQ-SITE-8). */
export function SystemFrame() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  useEffect(() => {
    if (!theme) return;
    // Next declara un color por tema del sistema; este sigue al que la persona eligió en la app.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]:not([media])') ?? prepend("meta", { name: "theme-color" });
    meta.content = colors[theme].bg;
  }, [theme]);
  useEffect(() => {
    if (/SamsungBrowser/.test(navigator.userAgent)) prepend("link", { rel: "manifest", href: "/samsung.webmanifest" });
    // Solo Safari de iPhone y iPad tiene `standalone`, y lee la imagen al agregar la app a la pantalla de inicio.
    if ((navigator as { standalone?: boolean }).standalone === false) void addStartupImage().catch(() => undefined);
  }, []);
  return null;
}
