// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

const REPO_URL = "https://github.com/Nicolas-12000/matias";
const COMMERCIAL_URL = `${REPO_URL}/blob/main/COMMERCIAL.md`;

// Crédito del autor. La licencia exige mostrarlo (LICENSE, "Additional Terms"): no se quita ni se cambia.
export function AboutCredits() {
  const t = es.about;
  return (
    <div className="flex flex-col gap-1 text-sm">
      <p>{t.credit}</p>
      <p>{t.license}</p>
      <p className="flex gap-4">
        <a className="underline" href={REPO_URL}>{t.repo}</a>
        <a className="underline" href={COMMERCIAL_URL}>{t.commercial}</a>
      </p>
    </div>
  );
}
