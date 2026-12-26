import katex from "katex";

/** What a formula of the owner may not hold: the end of the formula, a place that was not filled, and links. */
const REFUSED = /\$|\\placeholder|\\(?:href|url|html\w*|includegraphics)\b/;

/** Whether the page can show a formula. The editor asks while it is written, and the server before it is saved. */
export function goodTex(tex: string): boolean {
  if (!tex.trim() || tex.length > 2000 || REFUSED.test(tex)) return false;
  try {
    katex.renderToString(tex, { throwOnError: true, strict: false });
    return true;
  } catch {
    return false;
  }
}

export const texHtml = (tex: string, displayMode: boolean) => katex.renderToString(tex, { displayMode, throwOnError: false, strict: false });
