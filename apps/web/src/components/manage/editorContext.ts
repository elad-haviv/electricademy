"use client";

import { createContext, type ReactNode } from "react";
import type { QuoteAttrs } from "@/lib/edits/law";
import type { Opened } from "@/lib/edits/open";

export interface EditorPage {
  /** What the locked pieces look like, rendered on the server. */
  rendered: Record<string, ReactNode>;
  names: Record<string, string>;
  /** The locked pieces that ordinary content can take the place of. */
  open: Record<string, Opened>;
  /** Full names of the laws, by their slug. */
  laws: Record<string, string>;
  /** What the page does when a block asks for a dialog. */
  onNote: (excerpt: string) => void;
  onMedia: (pos: number, attrs: Record<string, unknown>) => void;
  onMath: (pos: number | null) => void;
  onQuote: (pos: number, attrs: QuoteAttrs) => void;
  onOpened: (computed: boolean) => void;
}
const none = () => {};
export const EditorContext = createContext<EditorPage>({ rendered: {}, names: {}, open: {}, laws: {}, onNote: none, onMedia: none, onMath: none, onQuote: none, onOpened: none });
