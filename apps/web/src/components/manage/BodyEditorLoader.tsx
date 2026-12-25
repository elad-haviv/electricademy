"use client";

import dynamic from "next/dynamic";
import type { BodyEditorProps } from "./BodyEditor";

/** The editor is a large piece of code, and only the site's managers ever need it. */
const BodyEditor = dynamic(() => import("./BodyEditor").then((m) => m.BodyEditor), { ssr: false, loading: () => <p role="status">העורך נטען...</p> });

export function BodyEditorLoader(props: BodyEditorProps) {
  return <BodyEditor {...props} />;
}
