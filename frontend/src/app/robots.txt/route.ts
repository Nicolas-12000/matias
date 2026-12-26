// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { INDEXABLE, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

/** Rastreadores que juntan texto para entrenar modelos. Los que leen por encargo de una persona no están aquí (REQ-SITE-3). */
const TRAINING = ["GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "Applebot-Extended", "meta-externalagent", "FacebookBot", "CCBot", "Bytespider", "Amazonbot", "cohere-training-data-crawler", "AI2Bot", "Diffbot", "ImagesiftBot", "omgili", "Timpibot"];

const RULES = `# Buscadores y asistentes que consultan por una persona: bienvenidos a las páginas públicas.
# Entrenar modelos con este contenido o copiarlo en masa no está permitido: ${SITE_URL}/terms
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=no
Allow: /
Disallow: /app/
Disallow: /app$

${TRAINING.map((name) => `User-agent: ${name}`).join("\n")}
Disallow: /

Sitemap: ${SITE_URL}/sitemap.xml
`;

export const GET = () => new Response(INDEXABLE ? RULES : "User-agent: *\nDisallow: /\n", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
