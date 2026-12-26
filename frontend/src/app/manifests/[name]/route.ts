// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors } from "@matias/design-tokens";
import manifest from "../../manifest";

export const dynamic = "force-static";
export const dynamicParams = false;

const NAMES = ["light", "dark", "samsung-light", "samsung-dark"];
export const generateStaticParams = () => NAMES.map((name) => ({ name: `${name}.webmanifest` }));

/** El manifest solo admite un color, y Android pinta con él su barra de abajo: hay uno por tema, con el color del menú (REQ-SITE-8). */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const base = manifest();
  const theme = name.includes("dark") ? "dark" : "light";
  const color = colors[theme].surface;
  // Android elige por tamaño: el de la pantalla principal ronda 83 dp y el de inicio 192 dp, así que este solo le sirve al inicio.
  const splash = { src: `/brand/splash-${theme}.png`, sizes: "1024x1024", type: "image/png" };
  // Samsung Internet pinta un marco blanco al abrir si hay un ícono `maskable`: sin él, elige entre los normales.
  const icons = name.startsWith("samsung") ? [base.icons![0], splash] : [...base.icons!, { ...splash, purpose: "maskable" }];
  // Según la versión de Android y de Chrome, la barra sale de uno o del otro: van iguales.
  return new Response(JSON.stringify({ ...base, icons, theme_color: color, background_color: color }), { headers: { "Content-Type": "application/manifest+json" } });
}
