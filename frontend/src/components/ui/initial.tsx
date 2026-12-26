// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { User } from "@phosphor-icons/react/dist/ssr/User";

/** La inicial de una persona; un ícono si no tiene nombre. Siempre va junto al nombre: el lector no la lee. */
export const Initial = ({ name, small = false }: { name: string | null | undefined; small?: boolean }) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-surface-2 font-serif ${small ? "size-32 text-body" : "size-48 text-title-2"}`}>{name?.trim() ? name.trim()[0]!.toUpperCase() : <User size={small ? 16 : 20} />}</span>
);
