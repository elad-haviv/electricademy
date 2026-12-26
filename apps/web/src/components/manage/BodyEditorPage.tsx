import type { ReactNode } from "react";
import { MdxPiece } from "@/components/Mdx";
import { editorState, itemHref, itemInfo } from "@/lib/edits/info";
import { LEGISLATION, legislationTitle } from "@electricademy/content";
import { toDoc } from "@/lib/edits/mdx";
import { openPiece, type Opened } from "@/lib/edits/open";
import { BodyEditorLoader } from "./BodyEditorLoader";
import { ConflictChooser } from "./ConflictChooser";

/** The visual editor of a lesson or an article, in the place of its text. The page checks that a manager asks for it. */
export async function BodyEditorPage({ kind, id }: { kind: "lesson" | "article"; id: string }) {
  const state = await editorState(kind, id);
  if (!state) return null;
  const href = itemHref(kind, id);
  if (state.conflicts.length) {
    return <ConflictChooser key={state.revision} kind={kind} id={id} href={href} revision={state.revision} conflicts={state.conflicts} />;
  }
  const info = await itemInfo(kind, id);
  const { doc, pieces } = toDoc(state.text);
  const rendered: Record<string, ReactNode> = Object.fromEntries(pieces.map((p) => [p.ref, <MdxPiece key={p.ref} source={p.source} inline={p.inline} />]));
  const open: Record<string, Opened> = Object.fromEntries(pieces.flatMap((p) => (p.inline ? [] : [[p.ref, openPiece(p.source)] as const])).filter((e): e is [string, Opened] => e[1] !== null));
  return (
    <BodyEditorLoader
      kind={kind}
      id={id}
      href={href}
      title={info?.title ?? ""}
      isPublic={info?.publicity?.value ?? true}
      doc={doc}
      base={state.base}
      rendered={rendered}
      names={Object.fromEntries(pieces.map((p) => [p.ref, p.name]))}
      open={open}
      laws={Object.fromEntries(LEGISLATION.map((l) => [l.slug, legislationTitle(l.slug) ?? l.slug]))}
      revision={state.revision}
      isDraft={state.isDraft}
    />
  );
}
