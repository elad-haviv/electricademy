"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileText, Film, Upload } from "lucide-react";
import { cn } from "@electricademy/ui";
import { getLibrary } from "@/lib/edits/actions";
import type { MediaItem, SitePicture } from "@/lib/media";
import { call, ManageButton, manageField, StatusLine } from "./ui";
import { sizeText, uploadFile } from "./upload";

export interface Picked {
  src: string;
  kind: MediaItem["kind"];
  name: string;
  alt: string;
  /** null = one of the site's own pictures. */
  item: MediaItem | null;
}

interface Sending {
  id: number;
  name: string;
  part: number;
  error?: string;
  file: File;
  stop: AbortController;
}

const KINDS = { image: "תמונות", video: "סרטונים", file: "PDF", bare: "בלי תיאור" } as const;
const ALL = "הכול";
/** What the owner uploaded; the other filters are the groups of the site's pictures. */
const OWN = "הועלו על ידך";
let nextId = 0;

/** One list of the files the owner uploaded and the site's own pictures, with search and upload. The page and the picker share it. */
export function MediaLibrary({ only, files, onOpen, turn = 0, onUploading }: { files?: File[]; only?: "image"; onOpen: (m: Picked) => void; /** Change it to read the library again. */ turn?: number; onUploading?: (busy: boolean) => void }) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [site, setSite] = useState<SitePicture[]>([]);
  const [error, setError] = useState("");
  const [from, setFrom] = useState(ALL);
  /** Among the uploads only. */
  const [kind, setKind] = useState<keyof typeof KINDS | null>(null);
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState<Sending[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let here = true;
    void call(getLibrary).then((r) => {
      if (!here) return;
      if (r.ok) {
        setItems(r.items);
        setSite(r.site);
      } else setError(r.error);
    });
    return () => {
      here = false;
    };
  }, [turn]);

  const busy = sending.some((s) => !s.error);
  useEffect(() => onUploading?.(busy), [busy, onUploading]);

  async function send(files: File[]) {
    setFrom(ALL);
    setKind(null);
    setQuery("");
    const jobs = files.map((file): Sending => ({ id: nextId++, name: file.name, part: 0, file, stop: new AbortController() }));
    setSending((s) => [...jobs, ...s]);
    const change = (id: number, next: Partial<Sending>) => setSending((s) => s.map((x) => (x.id === id ? { ...x, ...next } : x)));
    let last: MediaItem | null = null;
    // one after another: a phone holds one large picture at a time
    for (const job of jobs) {
      try {
        last = await uploadFile(job.file, (part) => change(job.id, { part }), job.stop.signal);
        const added = last;
        setItems((list) => [added, ...(list ?? [])]);
        setSending((s) => s.filter((x) => x.id !== job.id));
      } catch (e) {
        change(job.id, { error: (e as Error).message });
      }
    }
    // one file was chosen in order to use it, so go on with it
    if (jobs.length === 1 && last) onOpen(pickOf(last));
  }

  const sent = useRef(false);
  useEffect(() => {
    if (!files?.length || sent.current) return;
    sent.current = true;
    // after the first paint: the upload shows itself in the list
    setTimeout(() => void send(files), 0);
  });

  const words = query.trim().toLowerCase();
  const has = (...texts: string[]) => texts.join(" ").toLowerCase().includes(words);
  const uploads = (items ?? []).filter((i) => (!only || i.kind === only) && (!kind || (kind === "bare" ? !i.alt && i.kind !== "file" : i.kind === kind)) && has(i.name, i.alt));
  const pictures = site.filter((p) => (from === ALL || p.group === from) && has(p.name, p.alt, p.src));
  const tiles: (Picked & { note: string; detail: string })[] = [
    ...(from === ALL || from === OWN ? uploads.map((i) => ({ ...pickOf(i), note: i.alt || (i.kind === "file" ? "" : "בלי תיאור"), detail: sizeText(i.size) })) : []),
    ...(from === OWN ? [] : pictures.map((p) => ({ src: p.src, kind: "image" as const, name: p.name, alt: p.alt, item: null, note: p.group, detail: "" }))),
  ];
  const choose = (next: string) => {
    setFrom(next);
    setKind(null);
  };
  const chip = (on: boolean) =>
    cn(
      "min-h-11 rounded-full px-4 text-sm font-bold ring-1",
      on ? "bg-violet-700 text-white ring-violet-700 dark:bg-violet-300 dark:text-slate-950 dark:ring-violet-300" : "ring-slate-300 hover:bg-violet-50 dark:ring-slate-600 dark:hover:bg-violet-950",
    );

  return (
    <div
      className={cn("space-y-4 rounded-2xl", over && "outline-2 outline-offset-4 outline-violet-600 outline-dashed")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (e.dataTransfer.files.length) void send([...e.dataTransfer.files]);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ManageButton look="solid" onClick={() => input.current?.click()}>
          <Upload className="size-4" aria-hidden />
          העלאת קובץ
        </ManageButton>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={only ? "image/*" : "image/*,application/pdf,video/mp4"}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) void send(files);
          }}
        />
      </div>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="חיפוש לפי שם או תיאור" aria-label="חיפוש לפי שם או תיאור" className={manageField} />
      <div role="group" aria-label="סינון" className="flex flex-wrap gap-2">
        {[ALL, OWN, ...new Set(site.map((p) => p.group))].map((g) => (
          <button key={g} type="button" aria-pressed={from === g} className={chip(from === g)} onClick={() => choose(g)}>
            {g}
          </button>
        ))}
      </div>
      {from === OWN && !only && items !== null && items.length > 0 && (
        <div role="group" aria-label="סוג הקובץ" className="flex flex-wrap gap-2">
          {(Object.keys(KINDS) as (keyof typeof KINDS)[]).map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} className={chip(kind === k)} onClick={() => setKind(kind === k ? null : k)}>
              {KINDS[k]}
            </button>
          ))}
        </div>
      )}
      {error && <StatusLine message={{ text: error, error: true }} />}

      {sending.length > 0 && (
        <ul className="space-y-2">
          {sending.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-100 px-3 py-2 text-sm dark:bg-slate-800">
              <span className="min-w-0 flex-1 truncate font-semibold">{s.name}</span>
              {s.error ? (
                <>
                  <span role="alert" className="font-semibold text-rose-700 dark:text-rose-300">
                    {s.error}
                  </span>
                  <ManageButton
                    onClick={() => {
                      setSending((list) => list.filter((x) => x.id !== s.id));
                      void send([s.file]);
                    }}
                  >
                    ניסיון נוסף
                  </ManageButton>
                  <ManageButton look="quiet" onClick={() => setSending((list) => list.filter((x) => x.id !== s.id))}>
                    הסרה
                  </ManageButton>
                </>
              ) : (
                <>
                  <span>{s.part === 0 ? "מקטין..." : `מעלה ${Math.round(s.part * 100)}%`}</span>
                  <ManageButton look="quiet" onClick={() => s.stop.abort()}>
                    ביטול העלאה
                  </ManageButton>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {items === null ? (
        !error && <p role="status">טוען...</p>
      ) : from === OWN && items.length === 0 ? (
        <p className="rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center dark:border-slate-600">עוד לא העלית קבצים. אפשר לגרור לכאן קובץ או ללחוץ על &quot;העלאת קובץ&quot;.</p>
      ) : tiles.length === 0 ? (
        <p>
          לא נמצאו קבצים.{" "}
          <ManageButton
            look="quiet"
            onClick={() => {
              setQuery("");
              choose(ALL);
            }}
          >
            ניקוי הסינון
          </ManageButton>
        </p>
      ) : (
        <>
          <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
            {tiles.length === 1 ? "קובץ אחד" : `${tiles.length} קבצים`}
          </p>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {tiles.map(({ note, detail, ...picked }) => (
              <Tile key={picked.src} name={picked.name} note={note} detail={detail} kind={picked.kind} src={picked.src} onClick={() => onOpen(picked)} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

const pickOf = (i: MediaItem): Picked => ({ src: i.src, kind: i.kind, name: i.name, alt: i.alt, item: i });

export function MediaThumb({ kind, src, className }: { kind: MediaItem["kind"]; src: string; className?: string }) {
  if (kind !== "image") {
    const Icon = kind === "video" ? Film : FileText;
    return (
      <span className={cn("grid place-items-center bg-slate-100 dark:bg-slate-800", className)}>
        <Icon className="size-10 text-slate-500 dark:text-slate-400" aria-hidden />
      </span>
    );
  }
  // the site's own pictures are large, and there are many of them in the list
  if (src.startsWith("/images/") && !src.endsWith(".svg")) return <Image src={src} alt="" width={640} height={480} sizes="(min-width: 640px) 240px, 50vw" className={cn("bg-slate-100 object-contain dark:bg-slate-800", className)} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" className={cn("bg-slate-100 object-contain dark:bg-slate-800", className)} />;
}

function Tile({ name, note, detail, kind, src, onClick }: { name: string; note: string; detail: string; kind: MediaItem["kind"]; src: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="block w-full overflow-hidden rounded-xl text-start ring-1 ring-slate-300 hover:ring-2 hover:ring-violet-600 dark:ring-slate-600 dark:hover:ring-violet-300">
        <MediaThumb kind={kind} src={src} className="aspect-[4/3] w-full" />
        <span className="block space-y-0.5 p-2 text-xs">
          <span className="block truncate text-sm font-bold">{name}</span>
          <span className="block truncate text-slate-600 dark:text-slate-400">
            {note}
            {note && detail && " · "}
            <bdi>{detail}</bdi>
          </span>
        </span>
      </button>
    </li>
  );
}
