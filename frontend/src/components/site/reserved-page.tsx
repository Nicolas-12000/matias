// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import type { ReactNode } from "react";
import { Emblem } from "@/components/ui/matias";
import { RESERVED } from "@/lib/site";
import { StartLink } from "./session-links";

/** En modo reservado cada página pública muestra lo mismo: por dónde se entra (REQ-SITE-5). */
const ReservedPage = () => (
  <section className="mx-auto flex max-w-[560px] flex-col items-center gap-24 px-margin py-64 text-center">
    <Emblem className="w-full max-w-[240px]" />
    <h1 className="text-display">{es.site.reserved.title}</h1>
    <p className="text-text-muted">{es.site.reserved.body}</p>
    <StartLink />
  </section>
);

export const reservable = <P,>(Page: (props: P) => ReactNode | Promise<ReactNode>) => (RESERVED ? ReservedPage : Page);
