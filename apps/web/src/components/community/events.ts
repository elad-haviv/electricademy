/** What a message asks of the reply box at the end of the page. */
export type ComposerRequest = { type: "quote"; post: number; name: string; text: string } | { type: "reply"; id: string; name: string } | { type: "focus" };

const NAME = "community:compose";
export const askComposer = (detail: ComposerRequest) => window.dispatchEvent(new CustomEvent(NAME, { detail }));
export function onComposerRequest(run: (r: ComposerRequest) => void) {
  const listen = (e: Event) => run((e as CustomEvent<ComposerRequest>).detail);
  window.addEventListener(NAME, listen);
  return () => window.removeEventListener(NAME, listen);
}

/** Something was read: the bell counts again. */
export const BELL = "community:notices";
export const refreshBell = () => void window.dispatchEvent(new Event(BELL));
