// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { ComponentProps } from "react";

const VARIANTS = {
  primary: "braided bg-accent text-accent-contrast active:opacity-80",
  secondary: "border border-border bg-surface text-text active:bg-surface-2",
  ghost: "text-accent active:bg-surface-2",
  danger: "text-danger active:bg-surface-2",
} as const;

type Props = ComponentProps<"button"> & { variant?: keyof typeof VARIANTS; busy?: boolean };

/** `busy` bloquea sin perder el foco: un botón con `disabled` lo suelta en plena acción. */
export function Button({ variant = "primary", busy = false, className = "", onClick, ...props }: Props) {
  return (
    <button
      type="button"
      aria-disabled={busy || undefined}
      onClick={busy ? (e) => e.preventDefault() : onClick}
      className={`inline-flex min-h-touch items-center justify-center gap-8 rounded-card px-16 text-label transition-[opacity,background-color] duration-[120ms] disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function IconButton({ label, className = "", ...props }: ComponentProps<"button"> & { label: string }) {
  return (
    <button
      type="button" aria-label={label}
      className={`inline-flex size-touch shrink-0 items-center justify-center rounded-card text-text active:bg-surface-2 disabled:opacity-40 ${className}`}
      {...props}
    />
  );
}
