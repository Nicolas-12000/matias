// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";

const FINE_FROM_PX = 64;

/** El dibujo ocupa esta parte del lienzo de 200: recortado aquí, `size` es su alto real y queda centrado. */
const BOUNDS = "22 35 156 164";

const Piece = ({ id, width = 200, height = 200 }: { id: string; width?: number; height?: number }) => <use href={`/brand/matias.svg#${id}`} width={width} height={height} />;

/** La cabeza por piezas, para poder mover una oreja o cerrar los ojos. */
const Head = ({ raised = false, asleep = false }: { raised?: boolean; asleep?: boolean }) => (
  <>
    <Piece id="head" />
    {raised && <Piece id="cheek" />}
    <g className={asleep ? "eyes-open" : ""}><Piece id="eyes" /></g>
    {asleep && <g className="eyes-closed"><Piece id="eyes-closed" /></g>}
    {/* La oreja gira alrededor de donde nace: ese punto queda en el origen. */}
    <g transform="translate(62 90)"><g className={raised ? "ear-raised" : ""}><g transform="translate(-62 -90)"><Piece id="ear-left" /></g></g></g>
    <Piece id="ear-right" />
  </>
);
const Portrait = ({ raised }: { raised?: boolean }) => <><Piece id="bust" /><Head raised={raised} /><Piece id="collar" /></>;

/** Monograma de Matías. Por debajo de 64 px usa el trazo grueso: el fino se pierde (DESIGN.md §1.3). */
export const Matias = ({ size, className = "" }: { size: number; className?: string }) => (
  <svg width={Math.round((size * 156) / 164)} height={size} viewBox={BOUNDS} className={`matias shrink-0 ${className}`} aria-hidden>
    {size < FINE_FROM_PX ? <Piece id="bold" /> : <Portrait />}
  </svg>
);

/** El monograma de un récord: da un salto con una oreja arriba y vuelve a su pose (DESIGN.md §5.4). */
export const ProudMatias = () => (
  <svg width={68} height={72} viewBox={BOUNDS} className="proud shrink-0 overflow-visible" aria-hidden><Piece id="bust" /><g className="proud-head"><Head raised /></g><Piece id="collar" /></svg>
);

/** Matías echado: espera cuando no hay datos y duerme en el día de descanso (DESIGN.md §1.5). */
export const RestingMatias = ({ asleep = false }: { asleep?: boolean }) => (
  <svg viewBox="20 60 276 134" className="pose w-full max-w-[240px]" aria-hidden>
    <Piece id="lying-body" width={300} />
    <Piece id="lying-paws" width={300} />
    <g className={asleep ? "doze" : "wonder"}><g transform="translate(0 26)"><Head asleep={asleep} /></g></g>
  </svg>
);

/** Matías sentado de perfil frente a la puerta: algo no está o no se puede llegar (DESIGN.md §1.5). */
export const MatiasAtTheDoor = () => (
  <svg viewBox="-12 -2 364 280" className="pose w-full max-w-[340px]" aria-hidden>
    <g className="door">
      <path d="M-6 262H346M212 262V6H332V262" />
      <path className="doorway" d="M223 262V17H321V262Z" />
      {/* La hoja gira sobre la bisagra: ese punto queda en el origen. */}
      <g transform="translate(321 262)"><g className="door-leaf">
        <path d="M-98 0V-245H0V0ZM-81 -224H-17V-150H-81ZM-81 -106H-17V-22H-81Z" />
        <circle cx="-88" cy="-128" r="4.5" />
      </g></g>
    </g>
    <g transform="translate(40 214)"><g className="tail-wag"><g transform="translate(-40 -214)"><Piece id="tail" width={240} height={280} /></g></g></g>
    <Piece id="sitting-side" width={240} height={280} />
    <Piece id="head-side" width={240} height={280} />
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
    <g className="matias"><g transform="translate(100 96)"><Portrait /></g></g>
  </svg>
);
