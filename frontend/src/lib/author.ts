// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { PROJECT_LINKS } from "./project-links";
import { SITE_URL } from "./site";

/** La misma persona para los buscadores en todas las páginas (REQ-SITE-7). */
export const AUTHOR = {
  "@type": "Person", "@id": `${SITE_URL}/about#author`, name: es.about.author, alternateName: "Nicolás García",
  jobTitle: es.site.about.role, url: `${SITE_URL}/about`, sameAs: [PROJECT_LINKS.author, PROJECT_LINKS.linkedin],
  knowsAbout: ["Backend", "Cloud", "Security", "DevSecOps", "Java", "Spring Boot", "Python", "TypeScript", "React", "PostgreSQL", "AWS", "Terraform"],
};
