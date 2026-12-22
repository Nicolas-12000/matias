// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

const REPO_URL = "https://github.com/Nicolas-12000/matias";
const COMMERCIAL_URL = `${REPO_URL}/blob/main/COMMERCIAL.md`;
const LICENSE_URL = `${REPO_URL}/blob/main/LICENSE`;
const link = "inline-flex min-h-touch items-center underline decoration-border underline-offset-4 hover:decoration-current";

// Crédito del autor. La licencia exige mostrarlo (LICENSE, "Additional Terms"): no se quita ni se cambia.
export function AboutCredits() {
  const t = es.about;
  return (
    <div className="flex flex-col gap-x-32 gap-y-8 text-label font-normal text-text-muted medium:flex-row medium:flex-wrap medium:items-center medium:justify-between">
      <p className="text-text">{t.credit}</p>
      <ul className="flex flex-wrap gap-x-24">
        <li><a className={link} href={REPO_URL}>{t.repo}</a></li>
        <li><a className={link} href={COMMERCIAL_URL}>{t.commercial}</a></li>
        <li><a className={link} href={LICENSE_URL}>{t.license}</a></li>
      </ul>
    </div>
  );
}
