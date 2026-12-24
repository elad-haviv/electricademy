import type { ReactNode } from "react";
import { teachingFuseTime } from "@electricademy/calc";
import { Mixed } from "./Mixed";

/** Drawings of the course's lessons, drawn in code so their figures match the text. */

const line = "stroke-slate-700 dark:stroke-slate-300";
const ink = "fill-slate-800 dark:fill-slate-200";
const soft = "fill-slate-600 dark:fill-slate-400";

export function Drawing({ title, label, width, height, children, note }: { title: string; label: string; width: number; height: number; children: ReactNode; note?: string }) {
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">{title}</figcaption>
      <div role="region" aria-label={title} tabIndex={0} dir="ltr" className="overflow-x-auto rounded-xl bg-white p-2 sm:p-3 ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ maxWidth: width * 1.5 }} className="mx-auto h-auto w-full [direction:ltr]" role="img" aria-label={label}>
          {children}
        </svg>
      </div>
      {note && <p className="mt-2 text-xs text-slate-600 dark:text-slate-400"><Mixed text={note} /></p>}
    </figure>
  );
}

export const He = ({ x, y, children, anchor = "middle", className = ink, size = 11, bold }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; className?: string; size?: number; bold?: boolean }) => (
  <text x={x} y={y} direction="rtl" textAnchor={anchor} fontSize={size} fontWeight={bold ? 700 : 400} className={className}>
    {children}
  </text>
);
export const En = ({ x, y, children, anchor = "middle", size = 11, className = ink }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end"; size?: number; className?: string }) => (
  <text x={x} y={y} textAnchor={anchor} fontSize={size} fontWeight={600} className={`font-mono ${className}`}>
    {children}
  </text>
);

/** Luminaires of a hall seen from above, evenly spaced, with half a spacing to the walls. */
export function LightingLayout({ a, b, nx, ny, title }: { a: number; b: number; nx: number; ny: number; title: string }) {
  const scale = 270 / a;
  const [w, h] = [a * scale, b * scale];
  const [dx, dy] = [a / nx, b / ny];
  const at = (i: number, j: number) => [48 + (i + 0.5) * dx * scale, 30 + (j + 0.5) * dy * scale] as const;
  const [x0, y0] = at(0, 0);
  const [x1] = at(1, 0);
  const [, y1] = at(0, 1);
  const n = (v: number) => String(Number(v.toFixed(2)));
  return (
    <Drawing title={title} width={360} height={h + 70} label={`${nx} על ${ny} גופים בחלל של ${a} על ${b} מטר. המרווח ${n(dx)} מטר לאורך ו-${n(dy)} מטר לרוחב.`}>
      <rect x="48" y="30" width={w} height={h} className={`fill-slate-50 dark:fill-slate-800 ${line}`} strokeWidth="2" />
      {Array.from({ length: nx * ny }, (_, k) => at(k % nx, Math.floor(k / nx))).map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x - 6} y={y - 3.5} width="12" height="7" rx="2" className="fill-amber-400 stroke-amber-700" />
      ))}
      <line x1={x0} x2={x1} y1={y0 + 12} y2={y0 + 12} className="stroke-brand-700 dark:stroke-brand-300" strokeWidth="1.5" />
      <En x={(x0 + x1) / 2} y={y0 + 24} size={10}>{n(dx)} m</En>
      <line x1={x0 - 12} x2={x0 - 12} y1={y0} y2={y1} className="stroke-brand-700 dark:stroke-brand-300" strokeWidth="1.5" />
      <En x={44} y={(y0 + y1) / 2 + 4} size={10} anchor="end">{n(dy)} m</En>
      <En x={50 + w / 2} y={h + 52}>{a} m</En>
      <En x={56 + w} y={30 + h / 2} anchor="start">{b} m</En>
    </Drawing>
  );
}

/** The path of a phase-to-earth fault current: out through the phase, back through the protective conductor. */
export function FaultPath() {
  const phase = "stroke-rose-700 dark:stroke-rose-400";
  const pe = "stroke-emerald-700 dark:stroke-emerald-400";
  return (
    <Drawing title="הדרך של זרם התקלה, בית המשאבות" width={360} height={232} label="זרם התקלה, 847 אמפר, יוצא מהשנאי, עובר במפסק ובמוליך המופע של 50 מילימטר רבוע לאורך 180 מטר, נכנס לגוף המשאבה דרך התקלה, וחוזר במוליך ההארקה של 25 מילימטר רבוע אל נקודת הכוכב של השנאי.">
      <circle cx="34" cy="85" r="18" className={`fill-none ${line}`} strokeWidth="2" />
      <circle cx="34" cy="108" r="18" className={`fill-none ${line}`} strokeWidth="2" />
      <He x={34} y={56} bold size={12}>השנאי</He>
      <path d="M52 85 H88" className={`fill-none ${phase}`} strokeWidth="3" />
      <rect x="88" y="74" width="30" height="22" className={`fill-white dark:fill-slate-900 ${line}`} strokeWidth="2" />
      <He x={103} y={66} bold size={12}>מפסק</He>
      <En x={103} y={112}>80 A</En>
      <path d="M118 85 H280" className={`fill-none ${phase}`} strokeWidth="3" />
      <He x={200} y={58} size={12}>מוליך המופע</He>
      <En x={200} y={75}>50 mm², 180 m</En>
      <rect x="280" y="66" width="72" height="72" rx="8" className={`fill-slate-100 dark:fill-slate-800 ${line}`} strokeWidth="2" />
      <He x={316} y={58} bold size={12}>המשאבה</He>
      <path d="M316 80 l-7 18 h13 l-8 20" className="fill-none stroke-amber-600" strokeWidth="3" />
      <path d="M316 138 V180 H34 V126" className={`fill-none ${pe}`} strokeWidth="3" strokeDasharray="8 4" />
      <He x={175} y={170} size={12}>מוליך ההארקה, הדרך חזרה</He>
      <En x={175} y={200}>25 mm², 180 m</En>
      <En x={200} y={110} size={14} className="fill-rose-800 dark:fill-rose-300">847 A →</En>
      <En x={175} y={222} size={14} className="fill-rose-800 dark:fill-rose-300">← 847 A</En>
    </Drawing>
  );
}

const DECADES = [100, 1000, 10000];
/** Current-time curves on log-log paper: the HV fuses against the main breaker, or the pump house feeder against the pump's breaker. */
export function SelectivityCurves({ pair }: { pair: "fuse" | "feeder" }) {
  const [i0, i1, t0, t1] = pair === "fuse" ? [100, 2000, 0.01, 100] : [100, 5000, 0.01, 100];
  const X = (i: number) => 40 + (Math.log10(i / i0) / Math.log10(i1 / i0)) * 305;
  const Y = (t: number) => 300 - (Math.log10(Math.min(Math.max(t, t0), t1) / t0) / Math.log10(t1 / t0)) * 270;
  // A curve that begins left of the axis is cut where it crosses it.
  const path = (points: [number, number][]) => points.filter(([i]) => i >= i0).map(([i, t], k) => `${k ? "L" : "M"}${X(i).toFixed(1)} ${Y(t).toFixed(1)}`).join(" ");
  const fuse = (rated: number): [number, number][] => Array.from({ length: 40 }, (_, k) => i0 * (i1 / i0) ** (k / 39)).filter((i) => i > 2.6 * rated && teachingFuseTime(i, rated) <= t1 && teachingFuseTime(i, rated) >= t0).map((i) => [i, teachingFuseTime(i, rated)]);
  const breaker = (setting: number, trip: number, clear: number, last: number): [number, number][] => [
    ...Array.from({ length: 30 }, (_, k) => 1.3 * setting * (trip / (1.3 * setting)) ** (k / 29)).map((i): [number, number] => [i, Math.min(t1, 10 * ((7.2 * setting) / i) ** 2)]),
    [trip, clear],
    [last, clear],
  ];
  const blue = "fill-none stroke-brand-700 dark:stroke-brand-300";
  const red = "fill-none stroke-rose-700 dark:stroke-rose-400";
  return (
    <Drawing
      title={pair === "fuse" ? "הנתיך מול המפסק הראשי, בזרמים של צד המתח הגבוה" : "המפסק של ל-7 מול מפסק המשאבה"}
      width={360}
      height={345}
      label={pair === "fuse" ? "בזרם של 460 אמפר המפסק הראשי מנתק אחרי 0.26 שנייה. נתיך של 40 אמפר נמס לפניו, אחרי 0.12 שנייה, ונתיך של 63 אמפר נמס אחריו, אחרי 0.56 שנייה." : "מפסק המשאבה מנתק מיד מעל 520 אמפר. המפסק של ל-7 מכויל ל-640 אמפר ומחכה 0.1 שנייה."}
      note="עקומות לימוד. בפרויקט משתמשים בעקומות של היצרן."
    >
      {[0.01, 0.1, 1, 10, 100].map((t) => (
        <g key={t}>
          <line x1="40" x2="345" y1={Y(t)} y2={Y(t)} className="stroke-slate-200 dark:stroke-slate-700" />
          <En x={36} y={Y(t) + 4} anchor="end" size={10} className={soft}>{t}</En>
        </g>
      ))}
      {DECADES.flatMap((d) => [1, 2, 5].map((m) => d * m)).filter((i) => i >= i0 && i <= i1).map((i) => (
        <g key={i}>
          <line x1={X(i)} x2={X(i)} y1="30" y2="300" className="stroke-slate-200 dark:stroke-slate-700" />
          <En x={X(i)} y={315} size={10} className={soft}>{i}</En>
        </g>
      ))}
      <En x={345} y={334} anchor="end" size={10} className={soft}>A</En>
      <En x={36} y={20} anchor="end" size={10} className={soft}>s</En>
      {pair === "fuse" ? (
        <>
          <path d={path(fuse(40))} className={red} strokeWidth="2.5" strokeDasharray="6 4" />
          <path d={path(fuse(63))} className={blue} strokeWidth="2.5" />
          <path d={`M${X(105)} ${Y(0.26)} H${X(460)} V${Y(0.01)}`} className={`fill-none ${line}`} strokeWidth="2.5" />
          <line x1={X(460)} x2={X(460)} y1="30" y2="300" className="stroke-amber-600" strokeWidth="1.5" strokeDasharray="3 3" />
          <En x={X(460) + 5} y={26} anchor="start" size={10}>460 A</En>
          <En x={X(112)} y={Y(26)} anchor="start" size={11} className="fill-rose-800 dark:fill-rose-300">40 A</En>
          <En x={X(185)} y={Y(20)} anchor="start" size={11} className="fill-brand-800 dark:fill-brand-200">63 A</En>
          <En x={X(150)} y={Y(0.26) - 6} size={11}>Q1, 0.26 s</En>
        </>
      ) : (
        <>
          <path d={path(breaker(40, 520, 0.02, 4500))} className={red} strokeWidth="2.5" strokeDasharray="6 4" />
          <path d={path([...breaker(80, 640, 0.1, 3200), [3200, 0.02], [4500, 0.02]])} className={blue} strokeWidth="2.5" />
          <line x1={X(3700)} x2={X(3700)} y1="30" y2="300" className="stroke-amber-600" strokeWidth="1.5" strokeDasharray="3 3" />
          <En x={X(3700) - 4} y={26} anchor="end" size={10}>3.7 kA</En>
          <En x={X(1300)} y={Y(0.1) - 7} size={11} className="fill-brand-800 dark:fill-brand-200">0.1 s</En>
          <He x={X(1300)} y={Y(0.1) - 20} className="fill-brand-800 dark:fill-brand-200">המפסק של ל-7</He>
          <He x={X(1300)} y={Y(0.02) - 7} className="fill-rose-800 dark:fill-rose-300">מפסק המשאבה</He>
        </>
      )}
    </Drawing>
  );
}

type Rung = { contacts: { name: string; nc?: boolean; latch?: string }[]; coil: string; text: string };
const RUNGS: Rung[] = [
  { contacts: [{ name: "PT < 4.0", latch: "P1" }, { name: "PT > 6.0", nc: true }, { name: "OK" }], coil: "P1", text: "משאבה ראשונה: מתחת ל-4 בר, ומחזיקה את עצמה עד 6" },
  { contacts: [{ name: "PT < 3.5" }, { name: "P1" }], coil: "T1", text: "טיימר: הלחץ נמוך מ-3.5 בר במשך 5 שניות" },
  { contacts: [{ name: "T1", latch: "P2" }, { name: "PT > 6.0", nc: true }, { name: "OK" }], coil: "P2", text: "המשאבה השנייה מצטרפת, ואף פעם לא באותו רגע" },
  { contacts: [{ name: "PT > 3.6 mA" }, { name: "I1.0" }, { name: "I1.1" }], coil: "OK", text: "המשדר תקין, יש מים במכל, ומעגל החירום סגור" },
];
/** The pump house's control program as a ladder: contacts on the left, the coil on the right. */
export function LadderDiagram() {
  const H = 100;
  return (
    <Drawing title="תוכנית הסולם של בית המשאבות" width={360} height={RUNGS.length * H + 8} label={RUNGS.map((r, i) => `שלב ${i + 1}: ${r.text}.`).join(" ")} note="לשם הקריאות הושמטו משוב המגענים, עומס היתר, משאבת שמירת הלחץ וחילוף התפקידים בין המשאבות. מגע עם קו אלכסוני הוא מגע סגור תמיד.">
      <line x1="8" x2="8" y1="6" y2={RUNGS.length * H} className={line} strokeWidth="3" />
      <line x1="352" x2="352" y1="6" y2={RUNGS.length * H} className={line} strokeWidth="3" />
      {RUNGS.map((r, k) => {
        const y = k * H + 54;
        return (
          <g key={k}>
            <He x={180} y={y - 36} size={11.5}>{r.text}</He>
            <path d={`M8 ${y} H352`} className={`fill-none ${line}`} strokeWidth="2" />
            {r.contacts.map((c, i) => {
              const x = 58 + i * 92;
              return (
                <g key={c.name}>
                  <rect x={x - 9} y={y - 10} width="18" height="20" className="fill-white dark:fill-slate-900" />
                  <path d={`M${x - 9} ${y - 10} V${y + 10} M${x + 9} ${y - 10} V${y + 10}${c.nc ? ` M${x - 13} ${y + 10} L${x + 13} ${y - 10}` : ""}`} className={`fill-none ${line}`} strokeWidth="2.5" />
                  <En x={x} y={y - 15} size={11}>{c.name}</En>
                  {c.latch && (
                    <>
                      <path d={`M${x - 38} ${y} V${y + 26} H${x - 9} M${x + 9} ${y + 26} H${x + 38} V${y} M${x - 9} ${y + 17} V${y + 35} M${x + 9} ${y + 17} V${y + 35}`} className={`fill-none ${line}`} strokeWidth="2" />
                      <En x={x + 16} y={y + 38} anchor="start" size={10}>{c.latch}</En>
                    </>
                  )}
                </g>
              );
            })}
            <circle cx="320" cy={y} r="15" className={`fill-white dark:fill-slate-900 ${line}`} strokeWidth="2.5" />
            <En x={320} y={y + 4} size={11}>{r.coil}</En>
          </g>
        );
      })}
    </Drawing>
  );
}
