// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { colors } from "@matias/design-tokens";
import { useEffect, useSyncExternalStore } from "react";
import { readTheme, subscribeTheme, type Theme } from "@/lib/theme";

/** Va de primero en el <head>, porque el navegador usa el primero; cambiar lo que pone Next no sirve, React lo repone. */
function put<K extends "meta" | "link">(id: string, tag: K, attributes: Partial<HTMLElementTagNameMap[K]>) {
  const found = document.getElementById(id);
  const element = Object.assign(found ?? document.createElement(tag), { id, ...attributes });
  if (!found) document.head.prepend(element);
}

/** iPhone no arma la pantalla de inicio con el manifest: hay que darle una imagen del tamaño exacto de su pantalla. */
async function putStartupImage(theme: Theme) {
  const icon = new Image();
  icon.src = `/brand/splash-${theme}.png`;
  await icon.decode();
  const canvas = document.createElement("canvas");
  canvas.width = screen.width * devicePixelRatio;
  canvas.height = screen.height * devicePixelRatio;
  const context = canvas.getContext("2d")!;
  context.fillStyle = colors[theme].surface;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const size = 192 * devicePixelRatio;
  context.drawImage(icon, (canvas.width - size) / 2, (canvas.height - size) / 2, size, size);
  put("startup-image", "link", { rel: "apple-touch-startup-image", media: "(orientation: portrait)", href: canvas.toDataURL() });
}

/** Lo que el teléfono pinta alrededor de la app sigue el tema que se ve en ella: las dos barras y la pantalla de inicio (REQ-SITE-8). */
export function SystemFrame() {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => null);
  useEffect(() => {
    if (!theme) return;
    put("top-bar", "meta", { name: "theme-color", content: colors[theme].bg });
    // Chrome lo revisa cada tanto y actualiza los colores de la app ya instalada.
    put("theme-manifest", "link", { rel: "manifest", href: `/manifests/${/SamsungBrowser/.test(navigator.userAgent) ? "samsung-" : ""}${theme}.webmanifest` });
    // Solo Safari de iPhone y iPad tiene `standalone`, y lee la imagen al agregar la app a la pantalla de inicio.
    if ((navigator as { standalone?: boolean }).standalone === false) void putStartupImage(theme).catch(() => undefined);
  }, [theme]);
  return null;
}
