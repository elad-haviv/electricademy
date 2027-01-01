import Link from "next/link";
import { ReportButton } from "@/components/feedback/ReportButton";
import { FigureZoom } from "./FigureZoom";
import { AskAiSparkle } from "./AskAiSparkle";
import { Badge, cn } from "@electricademy/ui";
import {
  ANSWER_BASIS_LABELS,
  EXAM_TOPICS,
  lawSectionHref,
  SCOPE_LABELS,
  type AnswerConfidence,
} from "@electricademy/content/license-exam";
import type { ClientFigure, ClientKey, ClientQuestion } from "@/lib/licenseExam";

// The bank numbers its options 1-4; keep that so learners can match the PDF.
const OPTION_LABELS = ["1", "2", "3", "4"];

/** A formula does not wrap, and a long one is wider than a phone: its paragraph scrolls, not the page. */
const longFormula = "overflow-x-auto overflow-y-hidden py-0.5";

/** Figures are cropped from a white PDF page, so they keep a white card in dark mode too. */
export function Figure({ figure, className }: { figure: ClientFigure; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pre-sized WebP crops, served as-is
    <img
      src={figure.src}
      alt={figure.alt}
      width={figure.w}
      height={figure.h}
      loading="lazy"
      decoding="async"
      // 200 dpi crops: show them at roughly the PDF's printed size
      style={{ width: Math.round(figure.w * 0.5) }}
      className={cn("h-auto max-w-full rounded-lg bg-white p-1 shadow-plate", className)}
    />
  );
}

export function QuestionMeta({ q, number }: { q: ClientQuestion; number?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {number !== undefined && <span className="font-bold text-brand-700 dark:text-brand-300">שאלה {number}</span>}
      <span className="text-slate-500 dark:text-slate-400">
        מאגר: שאלה {q.n}
        {q.serial && <> · קוד {q.serial}</>}
      </span>
      <Badge tone="brand">{EXAM_TOPICS[q.topic].title}</Badge>
      {q.level !== "all" && <Badge tone="pro">{SCOPE_LABELS[q.level]}</Badge>}
    </div>
  );
}

export function QuestionStem({ q }: { q: ClientQuestion }) {
  return (
    <div className="space-y-3">
      {q.stemRendered ? (
        <p className="sr-only">{q.stem.join(" ")}</p>
      ) : (
        q.stemHtml.map((html, i) => <div key={i} data-stem className={cn(longFormula, "text-lg leading-[1.65] font-medium")} dangerouslySetInnerHTML={{ __html: html }} />)
      )}
      {q.figures.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {q.figures.map((f) => (
            <FigureZoom key={f.src} figure={f} />
          ))}
        </div>
      )}
    </div>
  );
}

export type OptionState = "idle" | "selected" | "correct" | "wrong" | "dim";

/** Says in words what the colour of a reviewed option means (WCAG 1.4.1: not by colour alone). */
const STATE_TAG: Partial<Record<OptionState, { text: string; className: string }>> = {
  correct: { text: "✓ התשובה הנכונה", className: "text-emerald-800 dark:text-emerald-300" },
  wrong: { text: "✗ התשובה שלכם", className: "text-rose-800 dark:text-rose-300" },
};

export function OptionContent({ option, index, state }: { option: ClientQuestion["options"][number]; index: number; state?: OptionState }) {
  const tag = state && STATE_TAG[state];
  return (
    <span className="flex min-h-14 items-stretch">
      <span
        aria-hidden
        className={cn(
          "grid w-12 shrink-0 place-items-center text-lg font-black tabular-nums",
          state === "selected" ? "bg-brand-600 text-white dark:bg-brand-400 dark:text-slate-950" : "bg-brand-100 text-brand-900 dark:bg-slate-700 dark:text-white",
        )}
      >
        {OPTION_LABELS[index]}
      </span>
      <span className="min-w-0 flex-1 space-y-2 px-4 py-3.5">
        {option.rendered ? (
          <span className="sr-only">{option.text}</span>
        ) : option.html.includes('class="katex"') ? (
          // A button takes its name from text, not from MathML, so an option with a formula reads its
          // plain-text form ("15.16 kA") and hides the visual formula from assistive tech.
          <>
            <span className="sr-only">{option.text}</span>
            <span aria-hidden className={cn("block", longFormula)} dangerouslySetInnerHTML={{ __html: option.html }} />
          </>
        ) : (
          option.html && <span className="block" dangerouslySetInnerHTML={{ __html: option.html }} />
        )}
        {option.figures.map((f) => (
          <Figure key={f.src} figure={f} className="block" />
        ))}
        {tag && <span className={cn("block text-xs font-bold", tag.className)}>{tag.text}</span>}
      </span>
    </span>
  );
}

const STATE_CLASS: Record<OptionState, string> = {
  idle: "hover:bg-brand-100/70! dark:hover:bg-slate-700!",
  selected: "bg-brand-200! dark:bg-[#1b3a86]!",
  correct: "bg-emerald-50! picked [--picked:var(--color-emerald-500)] dark:bg-emerald-950/50!",
  wrong: "bg-rose-50! picked [--picked:var(--color-rose-500)] dark:bg-rose-950/50!",
  // dimmed, but text keeps its contrast: only the frame fades
  dim: "text-slate-700 dark:text-slate-300",
};

/**
 * The four options. Interactive when onPick is given; stateOf decides each option's look.
 * `disabled` locks the choice without disabling the buttons, so keyboard focus stays where it is.
 */
export function OptionList({
  q,
  stateOf,
  onPick,
  disabled,
}: {
  q: ClientQuestion;
  stateOf: (choice: number) => OptionState;
  onPick?: (choice: number) => void;
  disabled?: boolean;
}) {
  return (
    <ol className="grid gap-3" aria-label="תשובות">
      {q.options.map((o, i) => {
        const choice = i + 1;
        const state = stateOf(choice);
        const cls = cn("min-h-14 w-full rounded-xl bg-[#eaf2fb] overflow-hidden text-start text-[17px] leading-relaxed transition dark:bg-slate-900", STATE_CLASS[state]);
        return (
          <li key={i}>
            {onPick ? (
              <button
                type="button"
                className={cn(cls, disabled && "cursor-default")}
                aria-disabled={disabled || undefined}
                aria-pressed={state === "selected"}
                onClick={() => !disabled && onPick(choice)}
              >
                <OptionContent option={o} index={i} state={state} />
              </button>
            ) : (
              <div className={cls}>
                <OptionContent option={o} index={i} state={state} />
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const CONFIDENCE: Record<AnswerConfidence, { label: string; tone: "success" | "brand" | "pro" }> = {
  high: { label: "ודאות גבוהה", tone: "success" },
  medium: { label: "ודאות בינונית", tone: "brand" },
  low: { label: "ודאות נמוכה", tone: "pro" },
};

/** Shown under a question once its answer may be revealed. */
export function KeyNote({
  k,
  picked,
  ai,
}: {
  k: ClientKey | null | undefined;
  picked?: number | null;
  /** Shows the ✨ that opens the AI tutor (client components only). */
  ai?: { onAsk: () => void; open: boolean };
}) {
  if (!k) {
    return (
      <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-400">
        למאגר הרשמי אין מפתח תשובות, ולשאלה הזו עוד אין תשובה אצלנו. כדאי לבדוק מול התקנות ולשאול בדיון.
      </p>
    );
  }
  const right = picked === k.answer;
  return (
    <div className="space-y-3 rounded-xl bg-slate-50 p-5 text-base dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-2">
        {picked != null && (
          <strong>
            <span aria-hidden className={right ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}>{right ? "✓" : "✗"}</span> {right ? "נכון!" : "לא נכון."}
          </strong>
        )}
        <span className="inline-flex items-center gap-0.5">
          <span>
            התשובה: <strong>{OPTION_LABELS[k.answer - 1]}</strong>
          </span>
          {ai && <AskAiSparkle onClick={ai.onAsk} active={ai.open} />}
        </span>
        {k.basis?.map((b) => (
          <Badge key={b}>{ANSWER_BASIS_LABELS[b]}</Badge>
        ))}
        {k.confidence && <Badge tone={CONFIDENCE[k.confidence].tone}>{CONFIDENCE[k.confidence].label}</Badge>}
      </div>

      {k.html.explanation && <p className={cn(longFormula, "leading-relaxed")} dangerouslySetInnerHTML={{ __html: k.html.explanation }} />}

      {k.html.calculation && k.html.calculation.length > 0 && (
        <div>
          <p className="mb-1 font-semibold">חישוב</p>
          <div className="calc-lines space-y-1.5 overflow-x-auto rounded-lg bg-white p-3 leading-relaxed dark:bg-slate-950 shadow-plate">
            {/* one step per line; a line that is only a formula reads left to right */}
            {k.html.calculation.map((line, i) => (
              <div key={i} dir="auto" dangerouslySetInnerHTML={{ __html: line }} />
            ))}
          </div>
        </div>
      )}

      {k.references && k.references.length > 0 && (
        <div>
          <p className="mb-1 font-semibold">מקורות</p>
          <ul className="space-y-2">
            {k.references.map((r, i) => {
              const href = lawSectionHref(r);
              const label = `${r.title}${r.section ? `, סעיף ${r.section}` : ""}`;
              return (
                <li key={i}>
                  {href ? (
                    <Link href={href} className="font-semibold text-brand-700 underline dark:text-brand-300">
                      {label}
                    </Link>
                  ) : (
                    <span className="font-semibold">{label}</span>
                  )}
                  {r.quote && (
                    <blockquote className="mt-1 border-s-4 border-slate-300 ps-3 text-slate-700 dark:border-slate-700 dark:text-slate-300">
                      &quot;{r.quote}&quot;
                      {r.quoteUnverified && <span className="ms-1 text-xs text-amber-700 dark:text-amber-400">(לא נמצא מילה במילה בנוסח שבאתר)</span>}
                    </blockquote>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {k.interpretation && (
        <div>
          <p className="mb-1 font-semibold">ועדת הפרשנות</p>
          <p className={longFormula} dangerouslySetInnerHTML={{ __html: k.html.interpretation ?? "" }} />
        </div>
      )}

      {k.source && <p className="text-slate-500 dark:text-slate-400">מקור: {k.source}</p>}
      {k.html.note && (
        <p className={cn(longFormula, "text-amber-800 dark:text-amber-300")}>
          הערה: <span dangerouslySetInnerHTML={{ __html: k.html.note }} />
        </p>
      )}

      {k.status !== "verified" && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {k.confidence && k.confidence !== "high" && "מפתח התשובות הרשמי לא פורסם, וזו התשובה הסבירה ביותר לפי התקנות. "}
          התשובה וההסבר נוסחו בעזרת בינה מלאכותית ועוד לא נבדקו על ידי חשמלאי מוסמך. מצאתם טעות? לחצו על ״דיווח על טעות״ ליד השאלה.
        </p>
      )}
    </div>
  );
}

/** Opens the question's discussion in a new tab, so an exam or practice session in progress is kept; and the way to report a mistake in it. */
export function DiscussionLink({ n }: { n: number }) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
    <a href={`/license-exam/q/${n}#discussion`} target="_blank" rel="noopener" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
      דיון על השאלה <span aria-hidden>↗</span>
      <span className="sr-only"> (נפתח בכרטיסייה חדשה)</span>
    </a>
    <ReportButton about={`exam:${n}`} />
    </div>
  );
}
