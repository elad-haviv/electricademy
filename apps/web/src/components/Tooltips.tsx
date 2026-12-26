"use client";

import { useEffect, useRef } from "react";

const DELAY = 350;
/** Right after one tooltip the next shows at once, as when the mouse moves along a toolbar. */
const WARM = 400;
const GAP = 8;
const EDGE = 8;
/** A larger link without text, such as the one that covers a card, needs no tooltip. */
const ICON_SIZE = 64;

/** A button or a link that shows only an icon. A number that is a badge, and "✕", are aria-hidden. */
function iconOnly(el: Element) {
  const { width, height } = el.getBoundingClientRect();
  if (width > ICON_SIZE || height > ICON_SIZE) return false;
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll("[aria-hidden=true], .sr-only, svg").forEach((x) => x.remove());
  return !copy.textContent?.trim();
}

function find(from: EventTarget | null): { el: Element; text: string } | null {
  const el = from instanceof Element ? from.closest("[title], button, a[href]") : null;
  // The page inside a frame shows its own; the text editor reads any change of an attribute as an edit.
  if (!el || el.matches("iframe") || el.closest(".ProseMirror")) return null;
  const text = el.getAttribute("title") || (iconOnly(el) ? el.getAttribute("aria-label") : null);
  return text ? { el, text } : null;
}

/**
 * The site's one tooltip, mounted once in the layout. It shows the `title` of any element, in place of the browser's
 * own tooltip, and the `aria-label` of an icon button that has no title. It repeats what a screen reader already has,
 * so it is hidden from it. A finger gets none.
 */
export function Tooltips() {
  const bubble = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = bubble.current;
    if (!box?.showPopover) return;
    const [label, arrow] = box.children as unknown as [HTMLElement, HTMLElement];
    let current: Element | null = null;
    let taken: string | null = null;
    let timer = 0;
    let hiddenAt = -WARM;
    let lastKey = "";

    const hide = () => {
      clearTimeout(timer);
      if (box.matches(":popover-open")) {
        box.hidePopover();
        hiddenAt = performance.now();
      }
    };
    const leave = () => {
      hide();
      // unless the page has set a new one meanwhile
      if (current && taken !== null && !current.hasAttribute("title")) current.setAttribute("title", taken);
      current = taken = null;
    };
    const show = (el: Element, text: string) => {
      if (!el.isConnected) return;
      label.textContent = text;
      // the last to open is above the others, an open dialog included
      box.showPopover();
      const at = el.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = box;
      const page = document.documentElement.clientWidth;
      const middle = at.left + at.width / 2;
      const left = Math.max(EDGE, Math.min(middle - width / 2, page - width - EDGE));
      const above = at.bottom + GAP + height + EDGE > window.innerHeight;
      box.style.left = `${left}px`;
      box.style.top = `${above ? at.top - GAP - height : at.bottom + GAP}px`;
      arrow.style.left = `${Math.max(10, Math.min(middle - left, width - 10))}px`;
      arrow.style.top = above ? "100%" : "0";
    };

    const onOver = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      // still on the same button, whose title is away for now
      if (current && e.target instanceof Element && e.target.closest("[title], button, a[href]") === current) return;
      if (current && taken !== null && current.contains(e.target as Node) && !find(e.target)) return;
      leave();
      const next = find(e.target);
      if (!next) return;
      const { el, text } = next;
      current = el;
      taken = el.getAttribute("title");
      if (taken !== null) el.removeAttribute("title");
      timer = window.setTimeout(() => show(el, text), performance.now() - hiddenAt < WARM ? 0 : DELAY);
    };
    const onFocus = (e: FocusEvent) => {
      // only when the keyboard moved the focus, not when a closing dialog gave it back
      if (lastKey !== "Tab" && !lastKey.startsWith("Arrow")) return;
      const next = find(e.target);
      leave();
      if (next && next.el === e.target) {
        current = next.el;
        show(next.el, next.text);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      lastKey = e.key;
      hide();
    };
    const onPress = () => {
      lastKey = "";
      hide();
    };

    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true, passive: true };
    document.addEventListener("pointerover", onOver, options);
    document.documentElement.addEventListener("pointerleave", leave, { signal: listeners.signal });
    document.addEventListener("focusin", onFocus, options);
    document.addEventListener("focusout", leave, options);
    document.addEventListener("keydown", onKey, options);
    document.addEventListener("pointerdown", onPress, options);
    document.addEventListener("scroll", hide, options);
    return () => {
      leave();
      listeners.abort();
    };
  }, []);

  return (
    <div
      ref={bubble}
      popover="manual"
      aria-hidden
      data-tooltip
      className="pointer-events-none fixed inset-auto m-0 w-max max-w-64 overflow-visible rounded-lg bg-slate-900 px-3 py-1.5 text-center text-sm font-semibold text-white shadow-lg transition-opacity duration-150 dark:bg-slate-100 dark:text-slate-900 starting:opacity-0 print:hidden"
    >
      <span className="relative z-[1]" />
      <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-inherit" />
    </div>
  );
}
