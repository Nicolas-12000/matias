// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useState } from "react";
import { PublicRoutines, RoutineDays, type Summary } from "@/components/routines/community-screen";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { errorText } from "@/lib/error-text";
import { useBusy } from "@/lib/use-busy";
import { AdminPage } from "./admin-page";

const t = es.admin.routines;

export function PublicRoutinesScreen() {
  const [notice, setNotice] = useState<string | null>(null);
  // Otra llave vuelve a pedir la lista: la que salió ya no está.
  const [version, setVersion] = useState(0);
  return (
    <AdminPage title={es.admin.tabs.routines} intro={t.intro}>
      {notice && <p role="status" className="text-success">{notice}</p>}
      <PublicRoutines key={version} empty={t.empty} see={es.routines.community.seeOnly} detail={(routine, close) => (
        <Moderate routine={routine} onClose={close} onDone={() => { setNotice(interpolate(t.done, { name: routine.name })); setVersion(version + 1); }} />
      )} />
    </AdminPage>
  );
}

function Moderate({ routine, onClose, onDone }: { routine: Summary; onClose: () => void; onDone: () => void }) {
  const [sure, setSure] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, run] = useBusy();
  const unpublish = () => void run(async () => {
    try { await (await import("@/lib/auth/catalog")).unpublishRoutine(routine.id); onDone(); } catch (error) { setFailure(errorText(error, es.people.failed)); }
  });
  return (
    <Sheet title={routine.name} onClose={onClose}>
      <RoutineDays routine={routine}>
        {sure && <p role="alert">{t.unpublishHelp}</p>}
        {sure ? <Button key="sure" variant="danger" busy={busy} onClick={unpublish}>{t.unpublishSure}</Button> : <Button key="first" variant="danger" onClick={() => setSure(true)}>{t.unpublish}</Button>}
        {failure && <p role="alert" className="text-label font-normal text-danger">{failure}</p>}
      </RoutineDays>
    </Sheet>
  );
}
