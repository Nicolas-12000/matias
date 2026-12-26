// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { ClipboardText } from "@phosphor-icons/react/dist/ssr/ClipboardText";
import { Devices } from "@phosphor-icons/react/dist/ssr/Devices";
import { Handshake } from "@phosphor-icons/react/dist/ssr/Handshake";
import { es } from "@matias/i18n";

const t = es.account.benefits;
const ITEMS = [[Devices, t.devices], [ClipboardText, t.routines], [Handshake, t.coach]] as const;

/** Lo que da tener cuenta. Toma el color de donde está: panel de tinta o tarjeta. */
export const Benefits = () => (
  <ul className="flex flex-col gap-16 text-left">
    {ITEMS.map(([Icon, text]) => <li key={text} className="flex items-start gap-12"><Icon size={24} weight="light" className="shrink-0" aria-hidden />{text}</li>)}
  </ul>
);
