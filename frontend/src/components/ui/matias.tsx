// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

const FINE_FROM_PX = 64;

/** El dibujo ocupa esta parte del lienzo de 200: recortado aquí, `size` es su alto real y queda centrado. */
const BOUNDS = "22 35 156 164";

/** Monograma de Matías. Por debajo de 64 px usa el trazo grueso: el fino se pierde (DESIGN.md §1.3). */
export const Matias = ({ size, className = "" }: { size: number; className?: string }) => (
  <svg width={Math.round((size * 156) / 164)} height={size} viewBox={BOUNDS} className={`matias shrink-0 ${className}`} aria-hidden>
    <use href={`/brand/matias.svg#${size < FINE_FROM_PX ? "bold" : "fine"}`} width="200" height="200" />
  </svg>
);

/** Matías y su nombre: la única forma de ponerlos juntos, con el centro de las mayúsculas en el centro del dibujo. */
export const Wordmark = ({ size, className = "" }: { size: number; className?: string }) => (
  <span className={`inline-flex items-center gap-12 font-serif tracking-[0.08em] ${className}`}>
    <Matias size={size} /><span className="wordmark leading-none">{es.app.name}</span>
  </span>
);

/** Sello completo, desde 160 px: anillo de correa trenzada, nombre y lema en arco. */
export const Emblem = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 400 400" className={`emblem ${className}`} role="img" aria-label={es.app.name}>
    <path id="emblem-top" d="M70 200 A130 130 0 0 1 330 200" fill="none" />
    <path id="emblem-bottom" d="M52 200 A148 148 0 0 0 348 200" fill="none" />
    <circle cx="200" cy="200" r="194" className="emblem-line" strokeWidth={1.5} />
    <circle cx="200" cy="200" r="184" className="emblem-line emblem-leash" pathLength={82 * 14} strokeDasharray="8 6" />
    <circle cx="200" cy="200" r="172" className="emblem-line" strokeWidth={1} />
    <text className="emblem-name"><textPath href="#emblem-top" startOffset="50%" textAnchor="middle">{es.app.name}</textPath></text>
    <text className="emblem-motto"><textPath href="#emblem-bottom" startOffset="50%" textAnchor="middle">{es.site.about.acronym.toUpperCase()}</textPath></text>
    <circle cx="46" cy="200" r="2.5" className="emblem-dot" />
    <circle cx="354" cy="200" r="2.5" className="emblem-dot" />
    <use href="/brand/matias.svg#fine" className="matias" x="100" y="96" width="200" height="200" />
  </svg>
);
