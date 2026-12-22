// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** El ✓ de la app. Con `drawn` se traza al aparecer. */
export const CheckMark = ({ drawn = false, className = "" }: { drawn?: boolean; className?: string }) => (
  <svg viewBox="0 0 16 16" className={`check-mark size-16 ${drawn ? "check-draw" : ""} ${className}`} aria-hidden>
    <path d="M3 8.5 6.5 12 13 4.5" pathLength={1} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
