// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Datos estructurados para buscadores (AGENTS.md §16.2). `<` se escapa: un texto no puede cerrar la etiqueta. */
export const JsonLd = ({ data }: { data: object[] }) => (
  <script type="application/ld+json">{JSON.stringify({ "@context": "https://schema.org", "@graph": data }).replaceAll("<", "\\u003c")}</script>
);
