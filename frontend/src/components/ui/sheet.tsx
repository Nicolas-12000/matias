// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { X } from "@phosphor-icons/react/dist/ssr/X";
import { es } from "@matias/i18n";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconButton } from "./button";

/** Hoja inferior sobre `<dialog>`: el navegador pone el foco, Escape y la capa superior (ADR-011). */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={titleId} onClose={onClose}
      className="sheet rounded-t-sheet medium:rounded-sheet"
      // El propio <dialog> solo recibe el toque cuando es fuera del contenido.
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="flex flex-col gap-16 px-16 pt-8 pb-[max(16px,env(safe-area-inset-bottom))] medium:px-24 medium:pb-24">
        <header className="flex items-center justify-between gap-8">
          <h2 id={titleId} className="text-title-2">{title}</h2>
          <IconButton label={es.app.close} className="-mr-12" onClick={() => ref.current?.close()}><X size={20} /></IconButton>
        </header>
        {children}
      </div>
    </dialog>
  );
}
