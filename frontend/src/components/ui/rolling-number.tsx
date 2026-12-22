// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { formatNumber } from "@matias/i18n";
import type { CSSProperties } from "react";

/** Un número que rueda del valor anterior al nuevo. Sin `from` es solo el número. */
export const RollingNumber = ({ from, to, order = 0 }: { from: number | null; to: number; order?: number }) => (
  from === null ? <span>{formatNumber(to)}</span> : (
    <span className="rolling" style={{ "--i": Math.min(order, 4) } as CSSProperties}>
      <span aria-hidden className="rolling-from">{formatNumber(from)}</span>
      <span className="rolling-to">{formatNumber(to)}</span>
    </span>
  )
);
