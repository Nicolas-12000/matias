// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

export type Theme = "light" | "dark";
const KEY = "theme";

/** Corre antes de pintar para que el tema elegido no parpadee. Sin preferencia guardada, manda el sistema. */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

const systemDark = () => matchMedia("(prefers-color-scheme: dark)");

/** El tema que se ve: el elegido o, mientras nadie elija, el del sistema (claro si el navegador no lo dice). */
export const readTheme = (): Theme => {
  const saved = localStorage.getItem(KEY);
  return saved === "light" || saved === "dark" ? saved : systemDark().matches ? "dark" : "light";
};

const CHANGED = "themechange";
export const subscribeTheme = (notify: () => void) => {
  const system = systemDark();
  addEventListener(CHANGED, notify);
  system.addEventListener("change", notify);
  return () => { removeEventListener(CHANGED, notify); system.removeEventListener("change", notify); };
};

export function saveTheme(theme: Theme): void {
  localStorage.setItem(KEY, theme);
  document.documentElement.dataset.theme = theme;
  dispatchEvent(new Event(CHANGED));
}
