// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { INDEXABLE, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

const t = es.site;
const link = (title: string, path: string, about: string) => `- [${title}](${SITE_URL}${path}): ${about}`;

/** Resumen para asistentes, hecho con los mismos textos del sitio: no puede prometer otra cosa (REQ-SITE-3). */
const SUMMARY = [
  `# ${es.app.name}`, `> ${es.app.description}`, t.hero.body, t.invite,
  `## ${t.llms.does}`, [t.progression, t.warmup, t.week, t.progress, t.huellas, ...t.more.points].map((p) => `- ${p.title}: ${p.body}`).join("\n"),
  `## ${t.guides.title}`, es.guides.items.map((g) => link(g.title, `/guides/${g.slug}`, g.description)).join("\n"),
  `## ${t.faq.title}`, t.faq.items.map((x) => `- ${x.q} ${x.a}`).join("\n"),
  `## ${t.llms.author}`, link(es.about.author, "/about", t.llms.authorBody),
  `## ${t.llms.contact}`, link(es.privacy.contactTitle, "/privacy#contact", t.llms.contactHow),
  `## ${t.llms.terms}`, t.llms.use, link(es.terms.title, "/terms", es.terms.description),
].join("\n\n");

export const GET = () => new Response(INDEXABLE ? `${SUMMARY}\n` : "", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
