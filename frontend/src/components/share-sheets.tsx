// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { DownloadSimple } from "@phosphor-icons/react/dist/ssr/DownloadSimple";
import { ShareNetwork } from "@phosphor-icons/react/dist/ssr/ShareNetwork";
import { es, interpolate } from "@matias/i18n";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { GROUP_NAMES } from "@/lib/exercise-data";
import type { Range } from "@/lib/progress-data";
import { useViewState } from "@/lib/use-view-state";
import type { Made } from "@/lib/share/document";
import type { Part } from "@/lib/share/documents";
import type { Huella, HuellaKind } from "@/lib/share/huellas";
import { useSyncState } from "@/lib/sync-state";
import { localDate } from "@/lib/workout-text";

const t = es.share;

/** El menú de compartir del teléfono, donde exista, y siempre la descarga. */
function FileActions({ file }: { file: File }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- la dirección nace y muere con este archivo
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  const canShare = navigator.canShare?.({ files: [file] }) ?? false;
  return (
    <div className="flex gap-8">
      {/* Cerrar el menú sin elegir a nadie también llega como error: no hay nada que avisar. */}
      {canShare && <Button className="flex-1" onClick={() => void navigator.share({ files: [file] }).catch(() => undefined)}><ShareNetwork size={16} aria-hidden />{t.share}</Button>}
      <a href={url} download={file.name} className={`inline-flex min-h-touch flex-1 items-center justify-center gap-8 rounded-card px-16 text-label ${canShare ? "border border-border" : "braided bg-accent text-accent-contrast"}`}><DownloadSimple size={16} aria-hidden />{t.download}</a>
    </div>
  );
}

function Preview({ image, alt, className }: { image: Blob; alt: string; className: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const made = URL.createObjectURL(image);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- igual que en FileActions
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [image]);
  // eslint-disable-next-line @next/next/no-img-element -- vive en memoria: no hay nada que optimizar
  return url ? <img src={url} alt={alt} className={className} /> : null;
}

/** Mide lo mismo que los botones que vienen después: si la hoja cambiara de alto, el siguiente toque caería en otro lado. */
const Status = ({ failed }: { failed: boolean }) => <p role={failed ? "alert" : "status"} className={`flex min-h-touch items-center justify-center ${failed ? "text-danger" : "text-text-muted"}`}>{failed ? t.failed : t.making}</p>;

const KINDS = Object.keys(t.huellas.names) as HuellaKind[];

/** Historias listas para compartir (REQ-SHARE-2). */
export function HuellasSheet({ range, onClose }: { range: Range; onClose: () => void }) {
  const h = t.huellas;
  const [made, setMade] = useState<Array<{ huella: Huella; file: File }> | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState(0);
  const [stored] = useViewState("part");
  const part = GROUP_NAMES.find((g) => g === stored) ?? null;
  useEffect(() => {
    let open = true;
    void (async () => {
      const [{ loadHuellas }, { drawHuellas }, db] = await Promise.all([import("@/lib/share/huellas"), import("@/lib/share/huella-image"), getDb()]);
      const huellas = await loadHuellas(db, { today: localDate(), range, part });
      const files = await drawHuellas(huellas);
      if (open) setMade(huellas.map((huella, i) => ({ huella, file: files[i]! })));
    })().catch(() => { if (open) setFailed(true); });
    return () => { open = false; };
  }, [range, part]);
  const shown = made?.[picked];
  return (
    <Sheet title={h.title} onClose={onClose}>
      <p className="-mt-8 text-label font-normal text-text-muted">{interpolate(h.follows, { range: h.ranges[range], part: part ? es.exercises.groups[part].toLowerCase() : h.wholeBody })}</p>
      {!made && <Status failed={failed} />}
      {made?.length === 0 && <p className="text-text-muted">{h.none}</p>}
      {made && shown && (
        <>
          <Preview image={shown.file} alt={interpolate(h.alt, { value: shown.huella.value, phrase: shown.huella.phrase })} className="mx-auto h-[44dvh] rounded-card border border-border" />
          {made.length > 1 && (
            <div role="group" aria-label={h.pick} className="mx-auto flex max-w-full gap-4 overflow-x-auto">
              {made.map(({ huella, file }, i) => (
                <button key={huella.kind} type="button" aria-pressed={i === picked} aria-label={h.names[huella.kind]} onClick={() => setPicked(i)} className={`shrink-0 rounded-field border p-4 ${i === picked ? "border-accent" : "border-transparent"}`}>
                  <Preview image={file} alt="" className="h-64 w-auto max-w-none rounded-field" />
                </button>
              ))}
            </div>
          )}
          <FileActions file={shown.file} />
          <p className="text-center text-label font-normal text-text-muted">{h.more}</p>
          <details>
            <summary className="flex min-h-touch cursor-pointer items-center justify-center text-label underline">{h.missing}</summary>
            <dl className="flex flex-col gap-12">
              {KINDS.filter((kind) => made.every((m) => m.huella.kind !== kind)).map((kind) => (
                <div key={kind}><dt className="text-label">{h.names[kind]}</dt><dd className="text-label font-normal text-text-muted">{h.needs[kind]}</dd></div>
              ))}
            </dl>
          </details>
        </>
      )}
    </Sheet>
  );
}

function DocumentSheet({ title, help, alt = t.pdf.preview, make, onClose, children }: { title: string; help: string; alt?: string; make: () => Promise<Made | null>; onClose: () => void; children?: ReactNode }) {
  // `from` dice de qué pedido salió: al cambiar lo que se incluye, el anterior deja de servir.
  const [result, setResult] = useState<{ from: () => Promise<Made | null>; made: Made | null } | null>(null);
  useEffect(() => {
    let open = true;
    make().then((made) => { if (open) setResult({ from: make, made }); }, () => { if (open) setResult({ from: make, made: null }); });
    return () => { open = false; };
  }, [make]);
  const current = result?.from === make ? result : null;
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="-mt-8 text-text-muted">{help}</p>
      {children}
      {/* La hoja anterior se queda mientras llega la nueva, para que nada salte. */}
      {!result && <div className="h-[40dvh]" />}
      {result?.made && <Preview image={result.made.preview} alt={alt} className={`mx-auto h-[40dvh] rounded-field border border-border ${current ? "" : "opacity-50"}`} />}
      {current?.made ? <FileActions file={current.made.file} /> : <Status failed={current !== null} />}
    </Sheet>
  );
}

async function makeRoutineImage(): Promise<Made | null> {
  const [{ routineHuella }, { drawHuellas }, { loadRoutine }, db] = await Promise.all([import("@/lib/share/huellas"), import("@/lib/share/huella-image"), import("@/lib/routine-data"), getDb()]);
  const routine = await loadRoutine(db);
  const huella = routine && routineHuella(routine, localDate());
  const [file] = huella ? await drawHuellas([huella]) : [];
  return file ? { file, preview: file } : null;
}

type Format = "image" | "pdf";
const FORMATS: ReadonlyArray<{ value: Format; label: string }> = [{ value: "image", label: t.routine.image }, { value: "pdf", label: t.routine.pdf }];

/** La rutina, como imagen para presumirla o como PDF para usarla (REQ-SHARE-8). */
export function RoutineShareSheet({ onClose }: { onClose: () => void }) {
  const author = useSyncState().account?.displayName ?? null;
  const [format, setFormat] = useState<Format>("image");
  const [makePdf] = useState(() => async () => (await import("@/lib/share/documents")).routinePdf(await getDb(), author));
  const image = format === "image";
  return (
    <DocumentSheet title={t.routine.title} help={image ? t.routine.imageHelp : t.routine.help} alt={image ? t.routine.imageAlt : undefined} make={image ? makeRoutineImage : makePdf} onClose={onClose}>
      <Segmented label={t.routine.as} options={FORMATS} value={format} onChange={setFormat} />
    </DocumentSheet>
  );
}

const PARTS = Object.keys(t.report.parts) as Part[];
const makeReport = (range: Range, author: string | null, parts: ReadonlySet<Part>) => async () => (await import("@/lib/share/documents")).reportPdf(await getDb(), { today: localDate(), range, parts, author });

export function ReportSheet({ range, onClose }: { range: Range; onClose: () => void }) {
  const author = useSyncState().account?.displayName ?? null;
  const [{ parts, make }, setChoice] = useState(() => { const all: ReadonlySet<Part> = new Set(PARTS); return { parts: all, make: makeReport(range, author, all) }; });
  const toggle = (part: Part) => {
    const next = new Set(parts);
    if (!next.delete(part)) next.add(part);
    // Un informe vacío no le sirve a nadie: la última parte no se quita.
    if (next.size > 0) setChoice({ parts: next, make: makeReport(range, author, next) });
  };
  return (
    <DocumentSheet title={t.report.title} help={t.report.help} make={make} onClose={onClose}>
      <div role="group" aria-label={t.report.include} className="flex flex-wrap gap-8">
        {PARTS.map((part) => (
          <button key={part} type="button" aria-pressed={parts.has(part)} onClick={() => toggle(part)} className={`min-h-touch rounded-card border px-16 text-label ${parts.has(part) ? "border-accent bg-accent text-accent-contrast" : "border-border text-text-muted"}`}>{t.report.parts[part]}</button>
        ))}
      </div>
    </DocumentSheet>
  );
}
