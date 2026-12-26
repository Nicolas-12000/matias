// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import NextLink from "next/link";
import type { ComponentProps } from "react";

/**
 * Sin precarga: Next pedía cada página enlazada al mostrar el enlace, y cada petición cuenta en el cupo del hosting.
 * Dentro de la app el service worker ya las tiene guardadas.
 */
export const Link = (props: ComponentProps<typeof NextLink>) => <NextLink prefetch={false} {...props} />;
