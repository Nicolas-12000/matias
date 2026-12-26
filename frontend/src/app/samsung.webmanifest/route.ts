// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import manifest from "../manifest";

export const dynamic = "force-static";

/** Samsung Internet pinta un marco blanco al abrir si hay un ícono `maskable`: aquí va el mismo dibujo, sin esa marca (REQ-SITE-8). */
export function GET() {
  const base = manifest();
  const icons = base.icons!.filter((icon) => icon.purpose === "maskable").map(({ src, sizes, type }) => ({ src, sizes, type }));
  return new Response(JSON.stringify({ ...base, icons }), { headers: { "Content-Type": "application/manifest+json" } });
}
