"use client";

import "mathlive/fonts.css";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { MathfieldElement } from "mathlive";
import { Trash2 } from "lucide-react";
import { cn } from "@electricademy/ui";
import { goodTex, texHtml } from "@/lib/edits/tex";
import { iconButtonClass, ManageButton, manageField } from "./ui";
import { useKeyboard } from "./useKeyboard";

// the fonts come from the site itself, and the field makes no sounds
MathfieldElement.fontsDirectory = null;
MathfieldElement.soundsDirectory = null;
MathfieldElement.locale = "he";

/** MathLive's own names for a few signs that KaTeX does not know. */
const plainTex = (tex: string) =>
  tex
    .replaceAll("\\mleft", "\\left")
    .replaceAll("\\mright", "\\right")
    .replace(/\\exponentialE(?![a-zA-Z])/g, "e")
    .replace(/\\imaginaryI(?![a-zA-Z])/g, "i")
    .replace(/\\differentialD(?![a-zA-Z])/g, "d");

/** `#@` is what was chosen, and `#?` a place to fill in. */
const PARTS = [
  { name: "שבר", show: "\\frac{a}{b}", put: "\\frac{#@}{#?}" },
  { name: "שורש", show: "\\sqrt{x}", put: "\\sqrt{#@}" },
  { name: "אינדקס תחתון", show: "x_n", put: "#@_{#?}" },
  { name: "חזקה", show: "x^2", put: "#@^{#?}" },
  { name: "כפל", show: "\\cdot", put: "\\cdot" },
  { name: "קטן או שווה", show: "\\le", put: "\\le" },
  { name: "גדול או שווה", show: "\\ge", put: "\\ge" },
  { name: "אוהם", show: "\\Omega", put: "\\Omega" },
  { name: "דלתא", show: "\\Delta", put: "\\Delta" },
  { name: "פי", show: "\\varphi", put: "\\varphi" },
];
const READY = [
  { name: "זרם תלת־מופעי", tex: "I_b=\\frac{P}{\\sqrt{3}\\,U\\cos\\varphi}" },
  { name: "זרם חד־מופעי", tex: "I_b=\\frac{P}{U\\cos\\varphi}" },
  { name: "תיאום מבטח ומוליך", tex: "I_b\\le I_n\\le I_z" },
  { name: "מפל מתח תלת־מופעי", tex: "\\Delta U=\\sqrt{3}\\,I_b L(r\\cos\\varphi+x\\sin\\varphi)" },
  { name: "התנגדות מוליך", tex: "R=\\frac{\\rho L}{S}" },
  { name: "לולאת תקלה", tex: "Z_s\\le\\frac{U_0}{I_a}" },
  { name: "עמידה בזרם קצר", tex: "S\\ge\\frac{\\sqrt{I^2t}}{k}" },
  { name: "קבלים לשיפור מקדם ההספק", tex: "Q_c=P(\\tan\\varphi_1-\\tan\\varphi_2)" },
];

export interface MathPanelProps {
  tex: string;
  alone: boolean;
  /** Whether the place allows a formula on a line of its own, and one inside a line. */
  canAlone: boolean;
  isNew: boolean;
  /** Where the formula is on the screen. */
  near: { top: number; bottom: number; left: number; right: number };
  onSave: (tex: string, alone: boolean) => void;
  onDelete: () => void;
  onClose: (focus: boolean) => void;
}

const WIDTH = 460;
/** The header of the site above, and the bar with the save button below. */
const EDGE = 72;

/** A formula is written as in Word, or as LaTeX. The two fields show the same formula all the time. */
export function MathPanel({ tex: first, alone: firstAlone, canAlone, isNew, near, onSave, onDelete, onClose }: MathPanelProps) {
  const [tex, setTex] = useState(first);
  const [alone, setAlone] = useState(firstAlone);
  const [error, setError] = useState("");
  /** The visual field cannot show every formula. Then there is only the text. */
  const [textOnly, setTextOnly] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const field = useRef<MathfieldElement>(null);
  const id = useId();
  const system = useKeyboard();
  const [own, setOwn] = useState(0);
  const keyboard = Math.max(system, own);

  const isChanged = (now: string) => now !== first || alone !== firstAlone;
  function save(now = tex) {
    if (!isChanged(now)) return isNew ? setError("עוד לא נכתבה נוסחה.") : onClose(true);
    const value = now.trim();
    if (!value) return setError("הנוסחה ריקה.");
    if (value.includes("\\placeholder")) return setError("נשאר בנוסחה מקום ריק למילוי.");
    if (!goodTex(value)) return setError("יש בנוסחה משהו שהאתר לא יודע להציג. אפשר לבדוק את השורה של LaTeX.");
    onSave(value, alone);
  }
  /** What the visual field holds this moment. It tells about a change only a little later. */
  const latest = useRef(() => first);
  /** The other way: what was typed as LaTeX shows in the visual field, and stays as it was typed. */
  const written = useRef<(value: string) => void>(() => {});
  const act = useRef({ save, isChanged, onClose });
  useEffect(() => {
    act.current = { save, isChanged, onClose };
  });

  useEffect(() => {
    const mf = new MathfieldElement();
    mf.setAttribute("aria-label", "הנוסחה");
    mf.dir = "ltr";
    mf.className = "math-input";
    holder.current!.append(mf);
    mf.menuItems = [];
    mf.setValue(first, { silenceNotifications: true });
    if (first && mf.errors.length) {
      mf.remove();
      // only the field itself can tell
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTextOnly(true);
      requestAnimationFrame(() => panel.current?.querySelector("textarea")?.focus());
      return;
    }
    field.current = mf;
    let known = mf.value;
    let typed = first;
    latest.current = () => {
      if (mf.value !== known) {
        known = mf.value;
        typed = plainTex(known);
      }
      return typed;
    };
    written.current = (value) => {
      mf.setValue(value, { silenceNotifications: true });
      known = mf.value;
      typed = value;
    };
    const read = () => {
      setTex(latest.current());
      setError("");
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && mf.mode !== "latex") {
        e.preventDefault();
        e.stopImmediatePropagation();
        act.current.save(latest.current());
      }
    };
    mf.addEventListener("input", read);
    mf.addEventListener("keydown", onKey, { capture: true });
    requestAnimationFrame(() => mf.focus());

    const keys = window.mathVirtualKeyboard;
    const measure = () => setOwn(keys.visible ? Math.round(keys.boundingRect.height) : 0);
    keys.addEventListener("geometrychange", measure);
    return () => {
      keys.removeEventListener("geometrychange", measure);
      keys.hide();
      mf.remove();
      field.current = null;
    };
  }, [first]);

  // a click elsewhere keeps what was written, as in Word
  useEffect(() => {
    const down = (e: PointerEvent) => {
      const at = e.target as Element;
      if (panel.current?.contains(at) || at.closest?.(".ML__keyboard, .ui-menu-container")) return;
      const now = field.current ? latest.current() : undefined;
      if (now === undefined) return act.current.save();
      if (act.current.isChanged(now)) act.current.save(now);
      else act.current.onClose(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, []);

  const put = (what: string) => {
    if (textOnly) return setTex(`${tex}${what.replace(/#@|#\?/g, "")}`);
    field.current?.insert(what, { focus: true, selectionMode: "placeholder" });
    setTex(latest.current());
    setError("");
  };

  const phone = typeof window !== "undefined" && window.innerWidth < 768;
  const below = near.bottom + 8;
  const left = Math.min(Math.max(8, (near.left + near.right) / 2 - WIDTH / 2), window.innerWidth - WIDTH - 8);
  // under the formula where there is room, and otherwise above it
  const [top, setTop] = useState(below);
  useLayoutEffect(() => {
    const height = panel.current!.offsetHeight;
    const lowest = window.innerHeight - EDGE - height;
    setTop(below <= lowest ? below : near.top - 8 - height >= EDGE ? near.top - 8 - height : Math.max(EDGE, lowest));
  }, [below, near.top]);
  const place = phone ? { bottom: keyboard } : { top, left, width: WIDTH };

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label={isNew ? "נוסחה חדשה" : "עריכת נוסחה"}
      style={place}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose(true);
      }}
      className={cn(
        "fixed z-40 space-y-3 overflow-y-auto bg-white p-4 shadow-2xl ring-1 ring-violet-600 dark:bg-slate-900 dark:ring-violet-400",
        phone ? "inset-x-0 max-h-[60dvh] rounded-t-3xl" : "max-h-[70dvh] rounded-2xl",
      )}
    >
      <div ref={holder} dir="ltr" hidden={textOnly} />
      <div role="group" aria-label="חלקי נוסחה" dir="ltr" className="flex gap-1 overflow-x-auto md:flex-wrap">
        {PARTS.map((p) => (
          <button key={p.name} type="button" title={p.name} aria-label={p.name} onMouseDown={(e) => e.preventDefault()} onClick={() => put(p.put)} className={cn(iconButtonClass, "size-10 md:size-9")}>
            <span aria-hidden dangerouslySetInnerHTML={{ __html: texHtml(p.show, false) }} />
          </button>
        ))}
      </div>
      <label className="block space-y-1 text-sm font-bold">
        LaTeX
        <textarea
          dir="ltr"
          rows={2}
          spellCheck={false}
          autoCapitalize="off"
          value={tex}
          onChange={(e) => {
            setTex(e.target.value);
            setError("");
            written.current(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey) return;
            e.preventDefault();
            save();
          }}
          aria-describedby={error ? id : undefined}
          className={cn(manageField, "font-mono text-sm max-md:text-base")}
        />
      </label>
      {textOnly && (
        <p className="text-sm">
          את הנוסחה הזאת עורכים כטקסט. כך היא נראית: <span dir="ltr" className="inline-block" dangerouslySetInnerHTML={{ __html: texHtml(tex, false) }} />
        </p>
      )}
      {isNew && (
        <label className="block text-sm font-bold">
          <span className="sr-only">נוסחה מוכנה</span>
          <select
            value=""
            onChange={(e) => {
              const ready = READY[Number(e.target.value)];
              if (ready) put(ready.tex);
            }}
            className={cn(manageField, "font-normal")}
          >
            <option value="">או להתחיל מנוסחה מוכנה...</option>
            {READY.map((r, i) => (
              <option key={r.name} value={i}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {canAlone && (
        <label className="flex min-h-9 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-5" checked={alone} onChange={(e) => setAlone(e.target.checked)} />
          בשורה נפרדת
        </label>
      )}
      {error && (
        <p id={id} role="alert" className="text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error}
        </p>
      )}
      <div className="flex items-center gap-2">
        <ManageButton look="solid" onClick={() => save()}>
          אישור
        </ManageButton>
        <ManageButton onClick={() => onClose(true)}>ביטול</ManageButton>
        {!isNew && (
          <button type="button" aria-label="מחיקת הנוסחה" title="מחיקת הנוסחה" onClick={onDelete} className={cn(iconButtonClass, "ms-auto")}>
            <Trash2 className="size-5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
