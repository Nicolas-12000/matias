// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { ArrowLeft } from "@phosphor-icons/react/dist/ssr/ArrowLeft";
import { es, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";

/** Salida de una pantalla de segundo nivel: instalada como app no hay botón «atrás» del navegador. */
export const BackLink = ({ href, name }: { href: string; name: string }) => (
  <Link href={href} aria-label={interpolate(es.app.nav.back, { name })} className="-ml-4 inline-flex min-h-touch items-center gap-8 self-start text-label text-text-muted transition-colors duration-[120ms] hover:text-text">
    <ArrowLeft size={20} aria-hidden />{name}
  </Link>
);
