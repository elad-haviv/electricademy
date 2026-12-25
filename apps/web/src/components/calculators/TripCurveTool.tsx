"use client";

import { useState, type ReactNode } from "react";
import { DELAY_STEPS, GROUND_LETTERS, groundPickup, groundTrip, phaseTrip, pickups, TRIP_OPTIONS, type TripFunction, type TripSettings } from "@electricademy/calc";
import { cn } from "@electricademy/ui";
import { currentRange, FN_COLOR, TripCurveChart } from "./TripCurveChart";

const START: TripSettings = { In: 1000, ir: 0.8, tr: 8, isd: 5, tsd: 0.2, i2t: false, ii: 12, ground: { step: 2, tg: 0.2 } };

const amps = (v: number) => `${Math.round(v).toLocaleString("en-US")} A`;
const Ltr = ({ children }: { children: ReactNode }) => (
  <bdi dir="ltr" className="font-mono">
    {children}
  </bdi>
);

/** Three significant digits, in a unit people read: ms, s, min or h. */
function duration(t: number): string {
  if (t < 1) return `${Math.round(t * 1000)} ms`;
  if (t < 120) return `${+t.toPrecision(3)} s`;
  if (t < 7200) return `${+(t / 60).toPrecision(2)} min`;
  return `${+(t / 3600).toPrecision(2)} h`;
}

/** On a phone, a control that gets the focus stops clear of the chart above it and of the site's bar below. */
const CLEAR = "scroll-mt-[calc(38dvh+8rem)] scroll-mb-28 lg:scroll-mt-24";

const EXPLAIN: Record<string, string> = {
  In: "הזרם הנומינלי של המפסק. כל הספים נגזרים ממנו, ולכן שינוי שלו מזיז את כל האופיין.",
  Ir: "הזרם המותר ברצף. הורדה שלו מזיזה את L שמאלה, וגם את S, כי Isd הוא כפולה של Ir.",
  tr: "ההשהיה בעומס יתר, נמדדת ב־6 × Ir. העלאה שלו מרימה את L: המפסק מחכה יותר.",
  Isd: "הסף של הקצר המושהה, ככפולה של Ir. צריך להיות מעל זרמי ההתנעה ומתחת לזרם הקצר המזערי.",
  tsd: "ההשהיה בקצר. היא נותנת למפסק שמתחתיו לנתק קודם, וזו הסלקטיביות.",
  Ii: "מעל הסף הזה אין השהיה מכוונת. הורדה שלו מקצרת את האזור הסלקטיבי.",
  Ig: "הסף של תקלת הארקה, לפי סכום זרמי המופעים והאפס. אינו תחליף למפסק מגן (פחת).",
  tg: "ההשהיה בתקלת הארקה.",
};

function Dial({ name, title, fn, options, index, format, sub, onChange }: { name: string; title: string; fn: TripFunction; options: number; index: number; format: string; sub: string; onChange: (index: number) => void }) {
  const angle = -135 + (270 * index) / (options - 1);
  const color = FN_COLOR[fn];
  const step = `${CLEAR} grid h-11 w-7 shrink-0 place-items-center rounded-lg bg-slate-800 text-lg font-bold text-white ring-1 ring-slate-600 hover:bg-slate-700 disabled:opacity-35 min-[360px]:w-9 sm:w-11`;
  return (
    <div className="rounded-xl bg-slate-900/70 p-2.5 ring-1 ring-slate-700">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs text-slate-300">{title}</span>
        <bdi dir="ltr" className="font-mono text-lg font-extrabold" style={{ color }}>
          {name}
        </bdi>
      </div>
      <div className="mt-1 flex items-center justify-between gap-1 [direction:ltr]">
        <button type="button" className={step} aria-label={`${name}: להוריד`} disabled={index === 0} onClick={() => onChange(index - 1)}>
          −
        </button>
        <span className="relative size-12 shrink-0 rounded-full min-[360px]:size-16 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
          <svg viewBox="-50 -50 100 100" aria-hidden className="size-full">
            <circle r={46} fill="#0d1425" stroke={color} strokeWidth={5} />
            {Array.from({ length: options }, (_, i) => (
              <line key={i} y1={-41} y2={-34} stroke={i === index ? color : "#dbe4f5"} strokeWidth={i === index ? 5 : 2.5} strokeLinecap="round" transform={`rotate(${-135 + (270 * i) / (options - 1)})`} />
            ))}
            <circle r={29} fill="#e6ebf5" />
            <g transform={`rotate(${angle})`} className="transition-transform duration-200">
              <rect x={-4} y={-27} width={8} height={23} rx={3} fill="#0b1226" />
            </g>
          </svg>
          {/* The dial is a real slider: drag sideways, or use the arrow keys. */}
          <input
            type="range"
            min={0}
            max={options - 1}
            step={1}
            value={index}
            aria-label={`${title}, ${name}`}
            aria-valuetext={`${format}, ${sub}`}
            onChange={(e) => onChange(Number(e.target.value))}
            className={cn(CLEAR, "absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0")}
          />
        </span>
        <button type="button" className={step} aria-label={`${name}: להעלות`} disabled={index === options - 1} onClick={() => onChange(index + 1)}>
          +
        </button>
      </div>
      <p className="mt-1.5 text-center font-mono text-sm font-bold text-white" dir="ltr">
        {format}
      </p>
      <p className="text-center font-mono text-xs text-slate-300" dir="ltr">
        {sub}
      </p>
    </div>
  );
}

function Toggle({ label, pressed, onClick, color }: { label: ReactNode; pressed: boolean; onClick: () => void; color: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(CLEAR, "inline-flex min-h-11 items-center gap-2 rounded-xl bg-slate-900/70 px-3 text-sm font-bold text-white ring-1 ring-slate-600 hover:bg-slate-800")}
    >
      <span aria-hidden className="relative h-5 w-9 rounded-full transition-colors" style={{ background: pressed ? color : "#475569" }}>
        <span className={cn("absolute top-0.5 size-4 rounded-full bg-white transition-all", pressed ? "left-4.5" : "left-0.5")} />
      </span>
      {label}
    </button>
  );
}

function Group({ fn, title, children, extra }: { fn: TripFunction; title: string; children?: ReactNode; extra?: ReactNode }) {
  return (
    <section aria-label={`${fn}: ${title}`} className="space-y-2">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-bold text-white">
          <span className="grid size-7 place-items-center rounded-lg font-extrabold text-slate-950" style={{ background: FN_COLOR[fn] }}>
            {fn}
          </span>
          {title}
        </h2>
        {extra}
      </div>
      {children && <div className="grid grid-cols-2 gap-2">{children}</div>}
    </section>
  );
}

export function TripCurveTool() {
  const [s, setS] = useState<TripSettings>(START);
  const [kept, setKept] = useState<TripSettings | null>(null);
  const [touched, setTouched] = useState<{ fn: TripFunction | null; name: string } | null>(null);
  const [current, setCurrent] = useState(6000);
  const [earthTest, setEarthTest] = useState(false);

  const set = (patch: Partial<TripSettings>, name: string, fn: TripFunction | null) => {
    setS((old) => ({ ...old, ...patch }));
    setTouched({ name, fn });
  };
  const Ir = s.ir * s.In;
  const at = pickups(s);
  const earth = earthTest && s.ground !== null;
  const [from, to] = currentRange(s.In);
  const testCurrent = Math.min(to, Math.max(from, current));
  const trip = earth ? groundTrip : phaseTrip;
  const early = trip(s, testCurrent, "min");
  const late = trip(s, testCurrent, "max");

  const setRating = (In: number) => {
    set({ In }, "In", null);
    setCurrent((c) => Math.round((c * In) / s.In));
  };
  const dial = <T,>(options: readonly T[], value: T) => ({ options: options.length, index: options.indexOf(value) });
  const instantFirst = at.I !== null && at.I <= at.S;

  return (
    <div className="on-dark rounded-3xl bg-gradient-to-b from-[#0a1330] via-[#12275c] to-[#0a1330] p-3 text-slate-100 sm:p-5">
      <div className="space-y-4 lg:grid lg:grid-cols-12 lg:grid-rows-[auto_1fr] lg:gap-5 lg:space-y-0">
        {/* On a phone the chart stays in view while the dials below it are turned: `contents` makes the whole tool its scroll area. */}
        <div className="contents lg:col-span-7 lg:block">
          <div className="sticky top-16 z-10 rounded-2xl bg-[#08112a] p-2 shadow-xl ring-1 ring-sky-400/35 lg:static lg:p-4">
            <TripCurveChart
              settings={s}
              kept={kept}
              active={touched?.fn ?? null}
              test={{ current: testCurrent, earth }}
              label={`אופיין זרם־זמן. עומס יתר מ־${amps(Ir)}, קצר מושהה מ־${amps(at.S)}, ${at.I === null ? "קצר מיידי כבוי" : `קצר מיידי מ־${amps(at.I)}`}${at.G === null ? "" : `, תקלת הארקה מ־${amps(at.G)}`}.`}
            />
          </div>
        </div>

        <div className="space-y-4 lg:col-span-5 lg:row-span-2">
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-32 flex-1 text-sm">
              <span className="mb-1 block font-bold text-white">
                זרם נומינלי <Ltr>In</Ltr>
              </span>
              <select value={s.In} dir="ltr" onChange={(e) => setRating(Number(e.target.value))} className="min-h-11 w-full rounded-xl bg-slate-900 px-3 font-mono font-bold text-white ring-1 ring-slate-500">
                {TRIP_OPTIONS.In.map((v) => (
                  <option key={v} value={v}>
                    {amps(v)}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" onClick={() => setKept(kept ? null : s)} aria-pressed={kept !== null} className="min-h-11 rounded-xl bg-slate-900 px-3 text-sm font-bold text-white ring-1 ring-slate-500 hover:bg-slate-800">
              {kept ? "הסתרת ההשוואה" : "שמירה להשוואה"}
            </button>
            <button
              type="button"
              onClick={() => {
                setS(START);
                setKept(null);
                setTouched(null);
                setCurrent(6000);
                setEarthTest(false);
              }}
              className="min-h-11 rounded-xl px-3 text-sm font-bold text-sky-200 underline underline-offset-4 hover:text-white"
            >
              איפוס
            </button>
          </div>

          <p role="status" className="min-h-16 rounded-xl bg-slate-950/50 p-3 text-sm leading-relaxed text-slate-200">
            {touched ? (
              <>
                <strong className="text-white" style={touched.fn ? { color: FN_COLOR[touched.fn] } : undefined}>
                  <Ltr>{touched.name}</Ltr>
                </strong>
                : {EXPLAIN[touched.name] ?? "במצב פעיל ההשהיה של S הופכת לשיפוע עד 10 × Ir, וכך קל יותר להתאים אותה לנתיך."}
              </>
            ) : (
              "סובבו חוגה וראו מה קורה לאופיין. הקו הוא אמצע התחום, והרצועה סביבו היא הסבולת."
            )}
          </p>

          <Group fn="L" title="עומס יתר">
            <Dial name="Ir" title="זרם רציף" fn="L" {...dial(TRIP_OPTIONS.ir, s.ir as 1)} format={`${s.ir} × In`} sub={amps(Ir)} onChange={(i) => set({ ir: TRIP_OPTIONS.ir[i]! }, "Ir", "L")} />
            <Dial name="tr" title="השהיה" fn="L" {...dial(TRIP_OPTIONS.tr, s.tr as 1)} format={`${s.tr} s`} sub="@ 6 × Ir" onChange={(i) => set({ tr: TRIP_OPTIONS.tr[i]! }, "tr", "L")} />
          </Group>

          <Group fn="S" title="קצר מושהה" extra={<Toggle label={<Ltr>I²t</Ltr>} pressed={s.i2t} color="#c2410c" onClick={() => set({ i2t: !s.i2t }, "I²t", "S")} />}>
            <Dial name="Isd" title="סף" fn="S" {...dial(TRIP_OPTIONS.isd, s.isd as 2)} format={`${s.isd} × Ir`} sub={amps(at.S)} onChange={(i) => set({ isd: TRIP_OPTIONS.isd[i]! }, "Isd", "S")} />
            <Dial name="tsd" title="השהיה" fn="S" {...dial(DELAY_STEPS, s.tsd)} format={`${s.tsd} s`} sub={s.i2t && s.tsd > 0 ? "@ 10 × Ir" : "I²t off"} onChange={(i) => set({ tsd: DELAY_STEPS[i]! }, "tsd", "S")} />
          </Group>

          <Group fn="I" title="קצר מיידי">
            <Dial name="Ii" title="סף" fn="I" {...dial(TRIP_OPTIONS.ii, s.ii as 2 | null)} format={s.ii === null ? "OFF" : `${s.ii} × In`} sub={at.I === null ? "–" : amps(at.I)} onChange={(i) => set({ ii: TRIP_OPTIONS.ii[i]! }, "Ii", "I")} />
            {instantFirst && (
              <p className="self-center text-sm text-amber-200">
                <Ltr>Ii</Ltr> נמוך מהסף של <Ltr>S</Ltr>, ולכן אין השהיה ואין סלקטיביות בקצר.
              </p>
            )}
          </Group>

          <Group
            fn="G"
            title="תקלת הארקה"
            extra={<Toggle label={s.ground ? "פעיל" : "כבוי"} pressed={s.ground !== null} color="#15803d" onClick={() => set({ ground: s.ground ? null : { step: 2, tg: 0.2 } }, "Ig", s.ground ? null : "G")} />}
          >
            {s.ground && (
              <>
                <Dial name="Ig" title="סף" fn="G" options={GROUND_LETTERS.length} index={s.ground.step} format={GROUND_LETTERS[s.ground.step]!} sub={amps(groundPickup(s.In, s.ground.step))} onChange={(step) => set({ ground: { ...s.ground!, step } }, "Ig", "G")} />
                <Dial name="tg" title="השהיה" fn="G" {...dial(DELAY_STEPS, s.ground.tg)} format={`${s.ground.tg} s`} sub="I²t off" onChange={(i) => set({ ground: { ...s.ground!, tg: DELAY_STEPS[i]! } }, "tg", "G")} />
              </>
            )}
          </Group>
        </div>

        <section aria-labelledby="trip-test" className="space-y-3 self-start rounded-2xl bg-slate-950/50 p-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="trip-test" className="font-bold text-white">
              מה יקרה בזרם של <Ltr>{amps(testCurrent)}</Ltr>?
            </h2>
            {s.ground && <Toggle label="זרם לאדמה" pressed={earthTest} color="#15803d" onClick={() => setEarthTest((v) => !v)} />}
          </div>
          <input
            type="range"
            dir="ltr"
            min={0}
            max={300}
            value={Math.round((300 * Math.log(testCurrent / from)) / Math.log(to / from))}
            aria-label="זרם לבדיקה"
            aria-valuetext={amps(testCurrent)}
            onChange={(e) => setCurrent(Number((from * (to / from) ** (Number(e.target.value) / 300)).toPrecision(2)))}
            className={cn(CLEAR, "h-11 w-full accent-sky-400")}
          />
          <p role="status" className="text-base">
            {!early ? (
              <strong className="text-emerald-300">המפסק נשאר סגור.</strong>
            ) : !late ? (
              <>
                <strong className="text-amber-200">בתחום הסבולת:</strong> ייתכן שינתק, לא לפני <Ltr>{duration(early.t)}</Ltr>, וייתכן שיישאר סגור.
              </>
            ) : (
              <>
                <strong style={{ color: FN_COLOR[early.fn] }}>
                  מנתק תוך <Ltr>{duration(early.t) === duration(late.t) ? duration(early.t) : `${duration(early.t)} – ${duration(late.t)}`}</Ltr>
                </strong>
                , לפי <Ltr>{early.fn === late.fn ? early.fn : `${early.fn} / ${late.fn}`}</Ltr>.
              </>
            )}
          </p>
        </section>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-slate-300">
        מודל לימודי. מדרגות הכיול והסבולות לפי הטבלאות שפורסמו ליחידות <Ltr>MicroLogic 5.0 A / 6.0 A</Ltr>; אצל יצרנים אחרים המדרגות שונות, ויש שקובעים את <Ltr>Isd</Ltr> לפי <Ltr>In</Ltr>. כושר הניתוק של המפסק אינו מוצג.
        את הכיול בפועל קובע המתכנן, לפי חישוב ולפי אופיין היצרן.
      </p>
    </div>
  );
}
