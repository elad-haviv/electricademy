"use client";

import { useState } from "react";
import Link from "next/link";
import { Bell, ChevronLeft, Clipboard, Check, Activity, PenTool, Play, RotateCcw, Settings, TriangleAlert, Zap } from "lucide-react";
import {
  amps,
  BREAKERS,
  breakerAmps,
  busLive,
  FEEDERS,
  feederLive,
  type BreakerId,
  type BreakerState,
  type Feeder,
  flowOf,
  INITIAL,
  LOAD_FAULT_A,
  type LoadId,
  operate,
  toggleFault,
  totalFlow,
} from "@/lib/flowEngineDemo";

/*
 * A pocket version of Flow Engine (formerly Blue Grid), in its dark theme: the IEC symbols and
 * voltage-level colours of its canvas, the mode switch and the frame that takes the mode's colour,
 * the device card and the switching log. As in the app, a click selects a device and shows its card;
 * the card's button (or a double click) operates it. Red marks a fault and nothing else.
 */

type Mode = "edit" | "sim";
type CompId = "grid" | "tx" | "bus" | BreakerId | LoadId;

// The app's live colours by voltage level, and its fault token.
const MV = "hsl(175, 85%, 42%)";
const LV = "hsl(193, 75%, 55%)";
const IDLE = "#e2e8f0";
const FAULT = "#ef4444";
const SELECT = "#3b82f6";

const STATE: Record<BreakerState, { name: string; tone: string; action: string }> = {
  closed: { name: "מחובר", tone: "text-emerald-400", action: "פתח" },
  open: { name: "מנותק", tone: "text-slate-300", action: "סגור" },
  trip: { name: "נשמט", tone: "text-amber-400", action: "אפס (פתח)" },
};

const isBreaker = (id: CompId): id is BreakerId => id in BREAKERS;
const feederOf = (id: CompId) => FEEDERS.find((f) => f.load === id || f.breaker === id);

function describe(id: CompId): { name: string; type: string; rows: [string, string][] } {
  if (id === "grid") return { name: "רשת חשמל", type: "רשת חשמל", rows: [["מתח נקוב", "22 kV"], ["הספק קצר", "250 MVA"], ["תדר", "50 Hz"]] };
  if (id === "tx") return { name: "T1", type: "שנאי", rows: [["הספק", "630 kVA"], ["יחס", "22/0.4 kV"], ["uk", "6%"], ["קבוצת חיבור", "Dyn11"]] };
  if (id === "bus") return { name: "לוח חלוקה ראשי", type: "פס צבירה", rows: [["מתח נקוב", "400 V"], ["זרם נקוב", "1250 A"]] };
  if (isBreaker(id)) {
    const b = BREAKERS[id];
    return { name: b.label, type: "מפסק זרם", rows: [["זרם נקוב", `${b.rating} A`], ["כושר ניתוק", `${b.icu} kA`], ["עקום ניתוק", "C"]] };
  }
  const f = feederOf(id)!;
  return { name: f.name, type: "עומס", rows: [["הספק", `${f.kva} kVA`], ["cos φ", String(f.pf)], ["מתח נקוב", "400 V"]] };
}

interface LogEntry {
  id: number;
  time: string;
  text: string;
}

export function FlowEngineWidget() {
  const [mode, setMode] = useState<Mode>("sim");
  const [net, setNet] = useState(INITIAL);
  const [selected, setSelected] = useState<CompId>("q2");
  const [log, setLog] = useState<LogEntry[]>([]);

  const sim = mode === "sim";
  const live = busLive(net);
  const alerts = net.faults.length + Object.values(net.breakers).filter((s) => s === "trip").length;

  const reset = () => {
    setNet(INITIAL);
    setLog([]);
  };

  const switchBreaker = (id: BreakerId) => {
    const from = STATE[net.breakers[id]].name;
    const to = net.breakers[id] === "open" ? STATE.closed.name : STATE.open.name;
    setNet(operate(net, id));
    setLog((l) => [
      { id: (l[0]?.id ?? 0) + 1, time: new Date().toLocaleTimeString("he-IL", { hour12: false }), text: `העברת מפסק זרם ${BREAKERS[id].label} ממצב ${from} למצב ${to}` },
      ...l,
    ].slice(0, 6));
  };

  const setFault = (f: Feeder) => {
    const next = toggleFault(net, f.load);
    setNet(next);
    // A new fault shows its result: the card of the breaker that tripped.
    if (next.breakers[f.breaker] === "trip" && net.breakers[f.breaker] !== "trip") setSelected(f.breaker);
  };

  /* ---- canvas ---- */

  const device = (id: CompId, label: string) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": label,
    "aria-pressed": selected === id,
    onClick: () => setSelected(id),
    onDoubleClick: () => {
      if (sim && isBreaker(id)) switchBreaker(id);
    },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setSelected(id);
      }
    },
    className: "cursor-pointer outline-none [&:focus-visible>.hit]:stroke-sky-300",
  });
  const hit = (id: CompId, x: number, y: number, w: number, h: number) => (
    <rect className="hit" x={x} y={y} width={w} height={h} rx="2" fill="transparent" stroke={selected === id ? SELECT : "transparent"} strokeWidth="1.5" strokeDasharray="4" />
  );
  /** A cable: grey-white in edit mode or when dead, solid when live, and moving dashes when current flows. */
  const wire = (x: number, y1: number, y2: number, on: boolean, flowing: boolean, color = LV) => (
    <line
      x1={x}
      x2={x}
      y1={y1}
      y2={y2}
      stroke={sim && on ? color : IDLE}
      strokeWidth={sim && on ? 3 : 1.5}
      strokeDasharray={sim && flowing ? "10 5" : undefined}
      className={sim && flowing ? "animate-wire-flow" : undefined}
    />
  );
  const port = (x: number, y: number, color: string) => <circle cx={x} cy={y} r="3.5" fill={color} />;
  const label = (x: number, y: number, name: string, value: string | null, anchor: "start" | "middle" | "end" = "start") => (
    <g aria-hidden className="pointer-events-none" textAnchor={anchor}>
      <text x={x} y={y} fill="#f1f5f9" fontSize="11" fontWeight="700">
        {name}
      </text>
      {value && (
        <text x={x} y={y + 12.5} fill="#cbd5e1" fontSize="9.5" fontWeight="500">
          {value}
        </text>
      )}
    </g>
  );

  const drawBreaker = (id: BreakerId, x: number, y: number, supplied: boolean) => {
    const state = net.breakers[id];
    const b = BREAKERS[id];
    const trip = sim && state === "trip";
    const color = !sim ? IDLE : trip ? FAULT : supplied ? LV : IDLE;
    return (
      <g key={id}>
        <g {...device(id, `מפסק זרם ${b.label}, ${b.rating}A: ${STATE[state].name}`)}>
          {hit(id, x - 15, y - 5, 34, 50)}
          <BreakerSymbol x={x - 10} y={y} state={state} color={color} width={sim && supplied && !trip ? 2.5 : 1.75} />
          {port(x, y, color)}
          {port(x, y + 40, sim && !(supplied && state === "closed") && !trip ? IDLE : color)}
        </g>
        {label(x + 21, y + 21, b.label, `${b.rating}A`)}
        {trip && (
          <text aria-hidden x={x - 19} y={y + 24} textAnchor="end" fill="#f87171" fontSize="10" fontWeight="700" className="pointer-events-none">
            TRIP
          </text>
        )}
      </g>
    );
  };

  const flowing = live && totalFlow(net).s > 0;
  const mvColor = sim ? MV : IDLE;
  const lvColor = sim ? LV : IDLE;
  const w = sim ? 2.5 : 1.75;
  const frame = !sim ? "border-blue-900" : alerts ? "border-red-900" : "border-emerald-900";

  return (
    <div className={`on-dark overflow-hidden rounded-2xl border-[3px] ${frame} bg-slate-950 text-slate-100 shadow-2xl transition-colors`}>
      {/* The app's floating bars: identity, mode switch, actions */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 p-2">
        <div className="flex h-11 min-w-0 items-center gap-2 justify-self-start rounded-2xl border border-slate-800 bg-slate-900/90 px-2.5">
          <FlowEngineMark className="size-6 shrink-0" />
          <span dir="ltr" className="hidden text-sm font-bold tracking-tight whitespace-nowrap min-[420px]:inline">
            Flow <span className="text-blue-400">Engine</span>
          </span>
        </div>

        <div role="radiogroup" aria-label="מצב עבודה" className="relative grid h-11 w-48 grid-cols-2 rounded-2xl border border-slate-800 bg-slate-900/90 p-1">
          <span
            aria-hidden
            className={`absolute inset-y-1 start-1 w-[calc(50%-4px)] rounded-xl transition-transform duration-300 ${sim ? "-translate-x-full bg-green-400/15" : "bg-blue-400/15"}`}
          />
          <button
            type="button"
            role="radio"
            aria-checked={!sim}
            onClick={() => {
              // As in the app, leaving the simulation wipes its state.
              setMode("edit");
              reset();
            }}
            className={`relative flex items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition-colors ${!sim ? "text-blue-300" : "text-slate-400 hover:text-slate-200"}`}
          >
            <PenTool className="size-3.5" aria-hidden />
            עריכה
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={sim}
            onClick={() => setMode("sim")}
            className={`relative flex items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition-colors ${sim ? "text-green-300" : "text-slate-400 hover:text-slate-200"}`}
          >
            <Play className={`size-3.5 ${sim ? "fill-current" : ""}`} aria-hidden />
            סימולציה
          </button>
        </div>

        <button
          type="button"
          onClick={reset}
          aria-label="איפוס הרשת"
          title="איפוס"
          className="grid size-11 place-items-center justify-self-end rounded-2xl border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white"
        >
          <RotateCcw className="size-4" aria-hidden />
        </button>
      </div>

      {/* Canvas */}
      <div className="relative bg-[linear-gradient(rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.06)_1px,transparent_1px)] bg-[size:20px_20px]">
        <p className="px-3 pt-1 text-xs text-slate-400">
          {sim ? "לחצו על רכיב כדי לראות את הנתונים שלו ולהפעיל אותו" : "מצב עריכה: לחצו על רכיב כדי לראות את המאפיינים שלו"}
        </p>
        <svg viewBox="96 6 408 306" className="h-auto w-full select-none [direction:ltr]" role="group" aria-label="תרשים חד־קווי של רשת חלוקה לדוגמה">
          {/* Cables first, the devices over them */}
          {wire(300, 50, 60, true, flowing, MV)}
          {wire(300, 112, 122, true, flowing)}
          {wire(300, 162, 180, live, flowing)}
          {FEEDERS.map((f, i) => {
            const x = 160 + i * 140;
            const on = feederLive(net, f);
            return (
              <g key={f.load}>
                {wire(x, 180, 196, live, on)}
                {wire(x, 236, 246, on, on)}
              </g>
            );
          })}

          <g {...device("grid", "רשת חשמל 22kV")}>
            {hit("grid", 280, 9, 40, 46)}
            <circle cx="300" cy="27" r="15" fill="#1e293b" stroke={mvColor} strokeWidth={w} />
            <path d="M291.6,27 q4.2,-8.4 8.4,0 q4.2,8.4 8.4,0" fill="none" stroke={mvColor} strokeWidth={w} />
            <line x1="300" x2="300" y1="42" y2="50" stroke={mvColor} strokeWidth={w} />
            {port(300, 50, mvColor)}
          </g>
          {label(328, 26, "רשת חשמל", "22kV")}

          <g {...device("tx", "שנאי T1, 630kVA")}>
            {hit("tx", 280, 57, 40, 58)}
            <g fill="none" stroke={mvColor} strokeWidth={w}>
              <circle cx="300" cy="78.5" r="11.2" />
              <circle cx="300" cy="93.5" r="11.2" />
              <path d="M300,60 V67 M300,105 V112" />
            </g>
            {port(300, 60, mvColor)}
            {port(300, 112, lvColor)}
          </g>
          {label(328, 83, "T1", "630kVA")}

          {drawBreaker("q0", 300, 122, true)}

          <g {...device("bus", "לוח חלוקה ראשי, פס צבירה 400V")}>
            {hit("bus", 105, 171, 390, 18)}
            <rect x="110" y="178" width="380" height="4" rx="1" fill={sim && live ? LV : IDLE} />
          </g>
          {label(488, 167, "לוח חלוקה ראשי", null, "end")}

          {FEEDERS.map((f, i) => {
            const x = 160 + i * 140;
            const on = feederLive(net, f);
            const faulted = sim && net.faults.includes(f.load);
            const color = faulted ? FAULT : sim && on ? LV : IDLE;
            return (
              <g key={f.load}>
                {drawBreaker(f.breaker, x, 196, live)}
                <g {...device(f.load, `עומס ${f.name}, ${f.kva}kVA${faulted ? ": קצר" : ""}`)}>
                  {hit(f.load, x - 18, 241, 36, 42)}
                  <LoadSymbol x={x - 10} y={246} color={color} width={sim && on ? 2.5 : 1.75} />
                  {port(x, 246, color)}
                  {faulted && <path d="M2,-9 L-7,2 L-1,2 L-2,9 L7,-2 L1,-2 Z" transform={`translate(${x + 13},265)`} fill="#facc15" stroke={FAULT} strokeWidth="1.5" strokeLinejoin="round" />}
                </g>
                {label(x, 295, f.name, `${f.kva}kVA`, "middle")}
              </g>
            );
          })}
        </svg>
        {sim && (
          <span
            className={`absolute end-3 top-8 flex items-center gap-1.5 rounded-full border bg-slate-900/90 px-3 py-1.5 text-xs font-bold ${alerts ? "border-red-800 text-red-300" : "border-slate-700 text-slate-200"}`}
          >
            <Bell className="size-3.5" aria-hidden />
            {alerts ? "תקלה" : "תקין"}
          </span>
        )}
      </div>

      {/* The app's side panels, under the canvas */}
      <div className="grid gap-2 p-2 sm:grid-cols-2">
        <section className={`rounded-2xl border border-slate-800 bg-slate-900/90 p-3 sm:order-2 ${sim ? "sm:min-h-[14.5rem]" : "sm:col-span-2"}`}>
          <h2 className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-white">
            {sim ? <Activity className="size-4 text-blue-400" aria-hidden /> : <Settings className="size-4 text-blue-400" aria-hidden />}
            {sim ? "מצב סימולציה" : "מאפייני בחירה"}
          </h2>
          {sim ? <SimCard id={selected} net={net} onOperate={switchBreaker} onFault={setFault} /> : <EditCard id={selected} />}
        </section>

        {sim && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3" aria-live="polite">
            <h2 className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-white">
              <Clipboard className="size-4 text-blue-400" aria-hidden />
              יומן מיתוגים
            </h2>
            {log.length === 0 ? (
              <p className="px-4 py-5 text-center text-xs leading-relaxed text-slate-400">היומן ריק. בצעו פעולת מיתוג כדי להוסיף שורה.</p>
            ) : (
              <ol className="max-h-48 space-y-1.5 overflow-y-auto" tabIndex={0} aria-label="שורות היומן">
                {log.map((e) => (
                  <li key={e.id} className="rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5">
                    <span className="flex items-center justify-between">
                      <span className="grid h-5 min-w-5 place-items-center rounded-full bg-blue-700 px-1 text-[11px] font-bold text-white">{e.id}</span>
                      <span dir="ltr" className="font-mono text-[11px] text-slate-300">
                        {e.time}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs font-bold">{e.text}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}
      </div>

      <Link
        href="/products#blue-grid"
        className="flex items-center justify-center gap-1 border-t border-slate-800 px-3 py-2.5 text-center text-xs font-bold text-blue-300 transition-colors hover:text-blue-200"
      >
        <span>
          <bdi>Flow Engine</bdi> המלא: 40 רכיבים, זרמי קצר, סלקטיביות ופקודות מיתוג
        </span>
        <ChevronLeft className="size-3.5 shrink-0" aria-hidden />
      </Link>
    </div>
  );
}

/* ---- the device card ---- */

function CardHead({ id, badge, state }: { id: CompId; badge?: { text: string; tone: string }; state?: BreakerState }) {
  const { name, type } = describe(id);
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-slate-700 bg-slate-800">
        <svg viewBox="-8 -2 56 48" className="size-9" aria-hidden>
          <CompSymbol id={id} />
        </svg>
      </span>
      <div className="min-w-0">
        <h3 className="truncate text-base leading-tight font-bold text-white">{name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
          {type !== name && type}
          {badge && <span className={`rounded-full px-2 py-0.5 font-semibold ${badge.tone}`}>{badge.text}</span>}
        </p>
      </div>
      {state && <span className={`ms-auto self-start text-lg leading-tight font-extrabold ${STATE[state].tone}`}>{STATE[state].name}</span>}
    </div>
  );
}

const BADGE = {
  live: { text: "מחובר וחי", tone: "bg-emerald-900/50 text-emerald-300" },
  // An open breaker is still live on its supply side.
  supplySide: { text: "צד ההזנה חי", tone: "bg-emerald-900/50 text-emerald-300" },
  dead: { text: "ללא מתח", tone: "bg-slate-800 text-slate-300" },
  fault: { text: "תקלה", tone: "bg-red-900/50 text-red-300" },
};
const ACTION = "w-full rounded-xl border-2 border-blue-400 px-3 py-2 text-sm font-bold text-blue-300 transition-colors hover:bg-blue-900/40";

function SimCard({ id, net, onOperate, onFault }: { id: CompId; net: typeof INITIAL; onOperate: (id: BreakerId) => void; onFault: (f: Feeder) => void }) {
  const live = busLive(net);

  if (isBreaker(id)) {
    const state = net.breakers[id];
    const b = BREAKERS[id];
    const feeder = feederOf(id);
    const current = breakerAmps(net, id);
    const load = Math.round((current / b.rating) * 100);
    const supplied = id === "q0" || live;
    return (
      <div className="space-y-2.5">
        <CardHead id={id} state={state} badge={state === "trip" ? BADGE.fault : !supplied ? BADGE.dead : state === "open" ? BADGE.supplySide : BADGE.live} />
        <button type="button" onClick={() => onOperate(id)} className={ACTION}>
          {STATE[state].action} <bdi>{b.label}</bdi>
        </button>
        {state === "trip" && feeder ? (
          <Alert title="תקלת זרם יתר" onRepair={net.faults.includes(feeder.load) ? () => onFault(feeder) : undefined}>
            ניתוק מגנטי (מיידי): <bdi dir="ltr">{`${LOAD_FAULT_A / 1000} kA > ${b.rating} A`}</bdi>
          </Alert>
        ) : (
          <>
            <div>
              <div className="flex justify-between text-xs text-slate-300">
                <span>
                  זרם מול <bdi>In</bdi>
                </span>
                <span dir="ltr" className="font-bold text-white">
                  {current.toFixed(1)} / {b.rating} A
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-700">
                <div className="h-full rounded-full bg-slate-400 transition-[width]" style={{ width: `${load}%` }} />
              </div>
            </div>
            <p className="flex items-center justify-between text-xs text-slate-300">
              <span>
                <bdi>Icu</bdi> מול <bdi>Ik max</bdi>
              </span>
              <span dir="ltr" className="flex items-center gap-1.5 font-bold text-white">
                <Check className="size-3.5 text-emerald-400" aria-hidden />
                {b.icu} ≥ {b.ikMax} kA
              </span>
            </p>
          </>
        )}
      </div>
    );
  }

  const feeder = feederOf(id);
  if (feeder) {
    const on = feederLive(net, feeder);
    const faulted = net.faults.includes(feeder.load);
    const flow = flowOf(on ? [feeder] : []);
    return (
      <div className="space-y-2.5">
        <CardHead id={id} badge={faulted ? BADGE.fault : on ? BADGE.live : BADGE.dead} />
        {faulted ? (
          <Alert title="קצר בעומס" onRepair={() => onFault(feeder)}>
            {net.breakers[feeder.breaker] === "trip" ? (
              <>
                <bdi>{BREAKERS[feeder.breaker].label}</bdi> נשמט וניתק את העומס.
              </>
            ) : (
              "העומס אינו מוזן."
            )}
          </Alert>
        ) : (
          <>
            <Tiles items={[["P", flow.p.toFixed(1), "kW"], ["Q", flow.q.toFixed(1), "kvar"], ["I", (on ? amps(feeder.kva) : 0).toFixed(1), "A"]]} />
            <button type="button" onClick={() => onFault(feeder)} className={`${ACTION} flex items-center justify-center gap-1.5`}>
              <Zap className="size-4 text-amber-400" aria-hidden />
              צור תקלה יזומה
            </button>
          </>
        )}
      </div>
    );
  }

  const total = totalFlow(net);
  const on = id !== "bus" || live;
  const volts = !on ? 0 : id === "bus" ? 0.4 : 22;
  return (
    <div className="space-y-2.5">
      <CardHead id={id} badge={on ? BADGE.live : BADGE.dead} />
      <Tiles items={[["P", total.p.toFixed(1), "kW"], ["Q", total.q.toFixed(1), "kvar"], ["cos φ", total.s ? total.pf.toFixed(2) : "–", ""]]} />
      {id === "tx" ? (
        <Tiles items={[["העמסה", String(Math.round((total.s / 630) * 100)), "%"], ["יחס", "22/0.4", "kV"], ["חיבור", "Dyn11", ""]]} />
      ) : (
        <Tiles items={[["מתח", String(volts), "kV"], ["תדר", on ? "50" : "0", "Hz"], ["S", total.s.toFixed(0), "kVA"]]} />
      )}
    </div>
  );
}

function EditCard({ id }: { id: CompId }) {
  return (
    <div className="grid items-center gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
      <CardHead id={id} />
      <dl className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {describe(id).rows.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-slate-700 px-2 py-1.5">
            <dt className="text-[11px] text-slate-400">{k}</dt>
            <dd dir="ltr" className="text-end text-sm font-bold text-white">
              {v}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Alert({ title, onRepair, children }: { title: string; onRepair?: () => void; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-xl border border-red-900 bg-red-950/60 p-2.5 text-xs font-semibold text-red-300">
      <p className="flex items-center gap-1.5">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        {title}
        {onRepair && (
          <button type="button" onClick={onRepair} className="ms-auto rounded-lg border border-red-700 px-2.5 py-1 font-bold text-red-200 hover:bg-red-900/50">
            תיקון התקלה
          </button>
        )}
      </p>
      <p className="mt-1.5 leading-relaxed">{children}</p>
    </div>
  );
}

function Tiles({ items }: { items: [string, string, string][] }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {items.map(([k, v, unit]) => (
        <div key={k} className="rounded-xl border border-slate-700 px-2 py-1.5">
          <div className="text-[11px] text-slate-400">{k}</div>
          <div dir="ltr" className="text-end text-sm font-bold whitespace-nowrap text-white">
            {v}
            {unit && <span className="ms-0.5 text-[10px] font-medium text-slate-300">{unit}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---- symbols (IEC 60617, the app's default set) and the brand mark ---- */

interface SymbolProps {
  x: number;
  y: number;
  color: string;
  width: number;
}

function BreakerSymbol({ x, y, state, color, width }: SymbolProps & { state: BreakerState }) {
  return (
    <g transform={`translate(${x},${y})`} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      <path d="M10,0 V10 M10,30 V40 M7.5,12.5 L12.5,7.5 M7.5,7.5 L12.5,12.5" />
      {state === "closed" ? (
        <>
          <path d="M10,10 V30 M11.3,17.5 H13.8 V15 H18.8 V17.5 H21.3 M11.3,21.3 H20" />
          <path d="M22,21.3 L18.3,22.8 V19.8 Z" fill={color} strokeWidth="1" />
        </>
      ) : (
        <>
          <path d="M17.5,12.5 L10,30 M16.3,18.8 L18.8,20 L20,17.5 L25,20 L23.8,22.5 L26.3,23.8 M13.8,22.5 L22.5,26.9" />
          <path d="M24,27.6 L20.5,27.4 L21.7,24.9 Z" fill={color} strokeWidth="1" />
        </>
      )}
    </g>
  );
}

function LoadSymbol({ x, y, color, width }: SymbolProps) {
  return (
    <g transform={`translate(${x},${y})`} stroke={color} strokeWidth={width} strokeLinecap="round">
      <path d="M10,0 V25" />
      <path d="M10,35 L4.6,23 H15.4 Z" fill={color} />
    </g>
  );
}

/** The symbol on the device card, in the neutral colour of the app's library. */
function CompSymbol({ id }: { id: CompId }) {
  if (isBreaker(id)) return <BreakerSymbol x={8} y={2} state="closed" color={IDLE} width={2} />;
  if (feederOf(id)) return <LoadSymbol x={10} y={3} color={IDLE} width={2} />;
  return (
    <g fill="none" stroke={IDLE} strokeWidth="2">
      {id === "grid" && <path d="M4,20 a16,16 0 1 0 32,0 a16,16 0 1 0 -32,0 M11.6,20 q4.2,-8.4 8.4,0 q4.2,8.4 8.4,0 M20,36 V44" />}
      {id === "tx" && (
        <>
          <circle cx="20" cy="15" r="10" />
          <circle cx="20" cy="28" r="10" />
          <path d="M20,0 V5 M20,38 V43" />
        </>
      )}
      {id === "bus" && <path d="M-4,22 H44" strokeWidth="4" />}
    </g>
  );
}

function FlowEngineMark({ className }: { className?: string }) {
  return (
    <svg viewBox="3 2 18 20" className={className} aria-hidden>
      <g transform="translate(24 0) scale(-1 1)">
        <path d="M3 7.5H8.5V16.5H15.5V22H3Z" fill="#2563EB" />
        <path d="M3 2H9A5 5 0 0 1 14 7V11H16A5 5 0 0 1 21 16V22H17V16A1 1 0 0 0 16 15H10V7A1 1 0 0 0 9 6H3Z" fill="#2DD4BF" />
      </g>
    </svg>
  );
}
