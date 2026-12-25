import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, Earth, green, greenInk, grid, Head, Lamp, line, panel, Path, Pin, red, redInk, soft, W, type LightColor } from "./base";

/** Drawings of the series circuit: the loop, its faults, its tests and its load. */

type LoopState = "normal" | "lamp-out" | "open" | "one-earth" | "two-earths";
const LOOP: Record<LoopState, { title: string; label: string; note?: string }> = {
  normal: { title: "מעגל טורי תקין", label: "וסת זרם מזין לולאה אחת ובה שנים עשר גופי תאורה. כולם דולקים, והזרם 6.6 אמפר זהה בכל הלולאה." },
  "lamp-out": { title: "נורה אחת נשרפה", label: "אותה לולאה. גוף אחד כבוי, והזרם ממשיך דרך שנאי הבידוד שלו אל שאר הגופים, שנשארים דולקים." },
  open: { title: "נתק בכבל", label: "אותה לולאה עם קטיעה בכבל. הזרם אפס, כל הגופים כבויים, והמתח של הווסת מופיע על שני צדי הקטיעה.", note: "שני צדי הנתק מסוכנים כל עוד הווסת מחובר." },
  "one-earth": { title: "תקלה אחת לאדמה", label: "אותה לולאה עם תקלה אחת לאדמה. אין דרך חזרה לזרם, כל הגופים דולקים כרגיל." },
  "two-earths": { title: "שתי תקלות לאדמה", label: "אותה לולאה עם שתי תקלות לאדמה. הזרם עובר באדמה בין שתי התקלות, ושישה הגופים שביניהן כבויים או עמומים." },
};
export function SeriesLoop({ state = "normal" }: { state?: LoopState }) {
  const xs = [105, 150, 195, 240, 285, 330];
  const lamps = [...xs.map((x) => ({ x, y: 50 })), ...[...xs].reverse().map((x) => ({ x, y: 150 }))];
  const dark = (i: number) => state === "open" || (state === "lamp-out" && i === 2) || (state === "two-earths" && i >= 3 && i <= 8);
  const live = state === "open" ? line : blue;
  return (
    <Drawing title={LOOP[state].title} label={LOOP[state].label} note={LOOP[state].note} width={W} height={198}>
      <Path d="M44 78 V50 H352 V150 H44 V122" className={live} width={2.5} />
      <Box x={12} y={78} w={64} h={44}>
        <He x={44} y={96} bold>וסת זרם</He>
        <En x={44} y={113} className={state === "open" ? redInk : blueInk}>{state === "open" ? "0 A" : "6.6 A"}</En>
      </Box>
      {lamps.map((l, i) => <Lamp key={i} x={l.x} y={l.y} r={8} color={dark(i) ? "off" : "yellow"} />)}
      {state === "open" && (
        <>
          <rect x="256" y="42" width="14" height="16" className="fill-white dark:fill-slate-900" />
          <Path d="M255 44 l5 12 M266 44 l5 12" className={red} width={2.5} />
          <He x={263} y={30} bold className={redInk}>כאן מופיע המתח</He>
        </>
      )}
      {(state === "one-earth" || state === "two-earths") && <Earth x={218} y={50} className={red} />}
      {state === "two-earths" && (
        <>
          <Earth x={218} y={150} className={red} />
          <Path d="M206 66 C190 90 190 140 205 164" className={red} dash="5 4" /><Head x={207} y={166} to="right" className={redInk} />
          <He x={138} y={98} bold className={redInk}>הזרם עוקף</He><He x={138} y={113} bold className={redInk}>דרך האדמה</He>
        </>
      )}
      {state === "one-earth" && <He x={218} y={104} bold className={soft}>אין דרך חזרה, אין שינוי באור</He>}
      {state === "lamp-out" && <He x={195} y={30} bold className={soft}>רק הגוף הזה כבוי</He>}
      {state === "normal" && <He x={218} y={104} bold className={soft}>אותו זרם בכל נקודה</He>}
      <He x={218} y={192} className={soft}>{state === "two-earths" ? "הקטע שבין התקלות כבוי" : state === "open" ? "כל המעגל כבוי" : ""}</He>
    </Drawing>
  );
}

/** Two circuits that feed alternate lights, whole and after one of them fails. */
export function Interleaving() {
  const xs = Array.from({ length: 10 }, (_, i) => 45 + i * 30);
  const row = (y: number, title: string, failed: boolean) => (
    <g>
      <He x={350} y={y - 24} anchor="start" bold>{title}</He>
      <Path d={`M20 ${y + 32} H340`} className={blue} />
      <Path d={`M20 ${y + 46} H340`} className={failed ? grid : green} dash={failed ? "5 4" : undefined} />
      {xs.map((x, i) => (
        <g key={x}>
          <Path d={`M${x} ${y + 8} V${y + (i % 2 ? 46 : 32)}`} className={i % 2 ? (failed ? grid : green) : blue} width={1.5} />
          <Lamp x={x} y={y} r={7} color={failed && i % 2 ? "off" : "yellow"} />
        </g>
      ))}
      <En x={12} y={y + 36} size={12} className={blueInk}>A</En>
      <En x={12} y={y + 50} size={12} className={greenInk}>B</En>
    </g>
  );
  return (
    <Drawing title="שני מעגלים משולבים" width={W} height={210} label="עשרה גופים בשורה אחת. מעגל A מזין את הראשון, השלישי וכן הלאה, ומעגל B את השאר. כשמעגל B נופל, כל גוף שני נשאר דולק ורואים עדיין את כל השורה.">
      {row(44, "שני המעגלים פועלים", false)}
      <line x1="15" x2="345" y1="106" y2="106" className={grid} />
      {row(148, "מעגל B נפל", true)}
    </Drawing>
  );
}

/** Finding an earth fault by halves: the section left after each measurement. */
export function HalfSplit() {
  const cell = 320 / 64;
  const rows = [
    { from: 0, to: 64, text: "כל המעגל: 64 תאים" },
    { from: 32, to: 64, text: "מדידה 1: נשארו 32" },
    { from: 32, to: 48, text: "מדידה 2: נשארו 16" },
    { from: 40, to: 48, text: "מדידה 3: נשארו 8" },
    { from: 40, to: 44, text: "מדידה 4: נשארו 4" },
    { from: 42, to: 44, text: "מדידה 5: נשארו 2" },
    { from: 42, to: 43, text: "מדידה 6: נשאר תא אחד" },
  ];
  return (
    <Drawing title="חלוקה לחצאים" width={W} height={258} label="מעגל של 64 תאים. כל מדידה מוציאה חצי מהחיפוש: 32, 16, 8, 4, 2, ואחרי שש מדידות נשאר תא אחד." note="בשטח מתחילים מהמקום שבו האור מתחלף מדולק לכבוי, ולכן לרוב צריך פחות מדידות.">
      {rows.map((r, i) => (
        <g key={r.text}>
          <He x={340} y={22 + i * 35} anchor="start">{r.text}</He>
          <rect x="20" y={27 + i * 35} width="320" height="11" rx="2" className={panel} />
          <rect x={20 + r.from * cell} y={27 + i * 35} width={Math.max((r.to - r.from) * cell, 5)} height="11" rx="2" className="fill-rose-600" />
        </g>
      ))}
    </Drawing>
  );
}

/** Where a field circuit is separated from everything that can feed it. */
export function IsolationPoints() {
  return (
    <Drawing title="ארבעה דברים שיכולים להחזיר מתח למעגל" width={W} height={214} label="משמאל לימין: הזנת החשמל לווסת, הווסת, מנתק המעגל והכבל לשדה. מעל הווסת מגיעה פקודה מהמגדל. מתחת לכבל השדה עובר כבל של מעגל שכן, שמשרה מתח.">
      <Path d="M8 110 H60 M124 110 H168 M228 110 H352" className={blue} width={3} />
      <Box x={60} y={88} w={64} h={44}><He x={92} y={114} bold>וסת</He></Box>
      <Box x={168} y={88} w={60} h={44}><He x={198} y={107} bold>מנתק</He><He x={198} y={122} bold>מעגל</He></Box>
      <Path d="M92 50 V84" dash="4 3" /><Head x={92} y={87} to="down" />
      <Box x={56} y={22} w={72} h={28}><He x={92} y={40}>המגדל</He></Box>
      <He x={300} y={98}>הכבל לשדה</He>
      <Path d="M228 160 H352" className={red} width={3} />
      <He x={290} y={180} className={redInk}>מעגל שכן, פעיל</He>
      <Path d="M262 154 V118 M290 154 V118 M318 154 V118" className={red} width={1.5} dash="3 3" />
      <Pin x={24} y={94} n={1} /><Pin x={142} y={36} n={2} /><Pin x={148} y={94} n={3} /><Pin x={336} y={138} n={4} />
      <He x={190} y={206} className={soft} size={10.5}>1 הזנה · 2 פיקוד מרחוק · 3 הווסת עצמו · 4 השראה ומגע</He>
    </Drawing>
  );
}

/** The current of a sine wave and of a thyristor regulator, with the same true RMS value. */
export function WaveForms() {
  const n = 160;
  const alpha = Math.PI / 2;
  // With a firing angle of 90 degrees half the energy is cut, so the peak is √2 higher for the same RMS value.
  const point = (i: number, chopped: boolean) => {
    const t = (i / n) * 4 * Math.PI;
    const v = Math.sin(t);
    return chopped ? (t % Math.PI < alpha ? 0 : v * Math.SQRT2) : v;
  };
  const curve = (y: number, chopped: boolean) => Array.from({ length: n + 1 }, (_, i) => `${i ? "L" : "M"}${(20 + i * 2).toFixed(1)} ${(y - point(i, chopped) * 34).toFixed(1)}`).join(" ");
  return (
    <Drawing title="שתי צורות גל, אותו זרם אפקטיבי" width={W} height={246} label="למעלה זרם בצורת סינוס. למטה זרם של וסת תיריסטורים, שמתחיל באמצע כל חצי מחזור וקופץ לשיא גבוה יותר. לשניהם אותו ערך אפקטיבי.">
      <He x={345} y={16} anchor="start" bold>סינוס</He>
      <line x1="20" x2="340" y1="66" y2="66" className={grid} />
      <Path d={curve(66, false)} className={blue} width={2.5} />
      <He x={345} y={122} anchor="start" bold>זרם קטוע של תיריסטורים</He>
      <line x1="20" x2="340" y1="182" y2="182" className={grid} />
      <Path d={curve(182, true)} className={red} width={2.5} />
    </Drawing>
  );
}

const STEPS = [
  { a: 2.8, pct: 0.15 },
  { a: 3.4, pct: 1.2 },
  { a: 4.1, pct: 5 },
  { a: 5.2, pct: 25 },
  { a: 6.6, pct: 100 },
];
/** Light against current for the five steps, on a logarithmic scale. */
export function IntensityCurve() {
  const x = (a: number) => 50 + ((a - 2.4) / 4.6) * 290;
  const y = (p: number) => 30 + ((2 - Math.log10(p)) / 3) * 170;
  return (
    <Drawing title="חמש דרגות: הזרם והאור" width={W} height={250} label={`גרף של עוצמת האור באחוזים מול הזרם באמפר: ${STEPS.map((s) => `${s.a} אמפר, ${s.pct} אחוז`).join("; ")}.`} note="האחוזים לפי FAA AC 150/5340-30J, סעיף 2.6.4, לתאורת שפה בעוצמה גבוהה. הציר האנכי לוגריתמי: כל קו גדול פי 10 מהקו שמתחתיו.">
      {[100, 10, 1, 0.1].map((p) => (
        <g key={p}>
          <line x1="50" x2="345" y1={y(p)} y2={y(p)} className={grid} />
          <En x={46} y={y(p) + 4} anchor="end" className={soft}>{p}%</En>
        </g>
      ))}
      <Path d={STEPS.map((s, i) => `${i ? "L" : "M"}${x(s.a)} ${y(s.pct)}`).join(" ")} className={blue} width={2.5} />
      {STEPS.map((s) => (
        <g key={s.a}>
          <circle cx={x(s.a)} cy={y(s.pct)} r="5" className="fill-amber-500 stroke-amber-800" />
          <En x={x(s.a) + (s.a > 6 ? -10 : -8)} y={y(s.pct) - 9} anchor="end">{s.pct}%</En>
          <En x={x(s.a)} y={220} className={soft}>{s.a}</En>
        </g>
      ))}
      <He x={200} y={242} className={soft}>הזרם, אמפר</He>
    </Drawing>
  );
}

/** Two circuits over five years: one low and steady, the other high and falling. */
export function InsulationTrend() {
  const years = [2022, 2023, 2024, 2025, 2026];
  const series = [
    { name: "מעגל א", values: [75, 58, 44, 33, 25], cls: blue, ink: blueInk },
    { name: "מעגל ב", values: [500, 180, 40, 7, 1], cls: red, ink: redInk },
  ];
  const x = (i: number) => 60 + i * 66;
  const y = (v: number) => 24 + ((3 - Math.log10(v)) / 3) * 170;
  return (
    <Drawing title="שני מעגלים, חמש שנים" width={W} height={236} label="מעגל א יורד מ-75 ל-25 מגה-אוהם. מעגל ב יורד מ-500 ל-1 מגה-אוהם באותן שנים." note="נתוני ההתחלה והסוף לפי הדוגמה שב־FAA AC 150/5340-26C, סעיף 5.1.3.1. ערכי הביניים שלנו, להמחשה.">
      {[1000, 100, 10, 1].map((v) => (
        <g key={v}>
          <line x1="50" x2="345" y1={y(v)} y2={y(v)} className={grid} />
          <En x={46} y={y(v) + 4} anchor="end" className={soft}>{v}</En>
        </g>
      ))}
      <En x={8} y={14} anchor="start" className={soft}>MΩ</En>
      {series.map((s) => (
        <g key={s.name}>
          <Path d={s.values.map((v, i) => `${i ? "L" : "M"}${x(i)} ${y(v).toFixed(1)}`).join(" ")} className={s.cls} width={2.5} />
          {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3.5" className={s.ink} />)}
        </g>
      ))}
      <He x={120} y={y(75) + 26} bold className={blueInk}>מעגל א</He>
      <He x={160} y={y(500) + 14} bold className={redInk}>מעגל ב</He>
      {years.map((t, i) => <En key={t} x={x(i)} y={216} className={soft}>{t}</En>)}
    </Drawing>
  );
}

/** A dead loop beside a live one: contact, and coupling through the insulation. */
export function CrossCircuit() {
  return (
    <Drawing title="איך מתח מגיע למעגל שניתקתם" width={W} height={206} label="שני כבלים מקבילים. העליון פעיל. התחתון מנותק משני קצותיו. משמאל הכבלים נוגעים במקום שבו הבידוד נפגע, ומימין המתח עובר דרך הבידוד כמו בקבל.">
      <Path d="M10 60 H350" className={red} width={5} />
      <He x={350} y={44} anchor="start" bold className={redInk}>מעגל A, פעיל</He>
      <Path d="M34 140 H326" width={5} />
      <circle cx="28" cy="140" r="5" className={`fill-none ${line}`} strokeWidth="2" /><circle cx="332" cy="140" r="5" className={`fill-none ${line}`} strokeWidth="2" />
      <He x={350} y={168} anchor="start" bold>מעגל B, מנותק בשני הקצוות</He>
      <Path d="M90 62 V138" className={red} width={4} />
      <circle cx="90" cy="100" r="11" className="fill-none stroke-amber-600" strokeWidth="3" />
      <He x={112} y={104} anchor="end" bold>מגע</He>
      <Path d="M250 62 V94 M232 94 H268 M232 104 H268 M250 104 V138" className={blue} width={2.5} />
      <He x={226} y={104} anchor="start" bold>צימוד קיבולי</He>
      <He x={180} y={196} className={soft}>בשני המקרים הנעילה של מעגל B לבדו לא מספיקה</He>
    </Drawing>
  );
}

/** One light with its isolation transformer, working and with an open secondary. */
export function TransformerStates() {
  const unit = (y: number, title: string, open: boolean) => (
    <g>
      <He x={350} y={y} anchor="start" bold>{title}</He>
      <Path d={`M10 ${y + 24} H150 M210 ${y + 24} H350`} className={blue} width={3} />
      <rect x="150" y={y + 14} width="60" height="38" rx="5" className={`${panel} ${line}`} strokeWidth="1.5" />
      <Path d={`M158 ${y + 24} q5.5 -9 11 0 t11 0 t11 0 t11 0`} className={blue} />
      <Path d={`M158 ${y + 42} q5.5 -9 11 0 t11 0 t11 0 t11 0`} className={open ? red : green} />
      <Path d={`M158 ${y + 42} H128 V${y + 70} H166 M202 ${y + 42} H232 V${y + 70} H194`} className={open ? red : green} />
      <Lamp x={180} y={y + 70} r={11} color={open ? "off" : "yellow"} />
      <En x={70} y={y + 16} className={blueInk}>6.6 A</En>
      <En x={290} y={y + 16} className={blueInk}>6.6 A</En>
      {open ? <He x={345} y={y + 74} anchor="start" bold className={redInk}>מתח גבוה מהרגיל</He> : <En x={290} y={y + 74} className={greenInk}>6.6 A, 6.8 V</En>}
    </g>
  );
  return (
    <Drawing title="שנאי הבידוד, לפני שהנורה נשרפת ואחרי" width={W} height={214} label="למעלה: 6.6 אמפר בכבל הראשוני ו-6.6 אמפר בנורה. למטה: הנורה שרופה, הצד המשני פתוח ומתחו עולה, והזרם בכבל הראשוני ממשיך להיות 6.6 אמפר." note="6.8 V הוא המתח על נורה של 45 W ב־6.6 A: 45 חלקי 6.6.">
      {unit(16, "הנורה דולקת", false)}
      <line x1="15" x2="345" y1="106" y2="106" className={grid} />
      {unit(124, "הנורה נשרפה", true)}
    </Drawing>
  );
}

/** What the regulator is made of, and the feedback that keeps the current constant. */
export function CcrBlocks() {
  const blocks = ["כניסה", "דרגת הספק", "שנאי יציאה"];
  return (
    <Drawing title="מה יש בתוך וסת זרם" width={W} height={186} label="משמאל לימין: הכניסה, דרגת ההספק ושנאי היציאה, שממנו יוצא הזרם לשדה. חיישן זרם ביציאה מחזיר מדידה לבקר, והבקר מתקן את דרגת ההספק. לבקר מגיעה גם פקודת הדרגה.">
      {blocks.map((b, i) => (
        <g key={b}>
          <Box x={26 + i * 96} y={28} w={78} h={40}><He x={65 + i * 96} y={52} bold>{b}</He></Box>
          <Path d={`M${104 + i * 96} 48 H${120 + i * 96}`} className={blue} width={3} />
        </g>
      ))}
      <Path d="M8 48 H26 M312 48 H350" className={blue} width={3} />
      <circle cx="326" cy="48" r="9" className="fill-none stroke-amber-600" strokeWidth="3" />
      <He x={352} y={24} anchor="start">חיישן זרם</He>
      <Path d="M326 58 V124 H206" dash="5 4" /><Head x={204} y={124} to="left" />
      <Box x={118} y={104} w={86} h={40}><He x={161} y={128} bold>הבקר</He></Box>
      <Path d="M161 104 V72" dash="5 4" /><Head x={161} y={69} to="up" />
      <Path d="M20 124 H114" dash="5 4" /><Head x={117} y={124} to="right" />
      <He x={66} y={116}>דרגה נבחרת</He>
      <He x={264} y={142}>הזרם הנמדד</He>
      <He x={180} y={176} className={soft}>הבקר משווה את הנמדד לנבחר, ומתקן</He>
    </Drawing>
  );
}

/** From the button in the tower to the light, and back. */
export function MonitoringPath() {
  const stations: [string, string][] = [["המגדל", "פקודה ותצוגה"], ["בקרה", "בחדר הווסתים"], ["וסת", "זרם ומתח"], ["גוף", "דולק או כבוי"]];
  return (
    <Drawing title="הפקודה הולכת, המצב חוזר" width={W} height={184} label="ארבע תחנות: המגדל, הבקרה בחדר הווסתים, הווסת וגוף התאורה. הפקודה עוברת מהמגדל אל הגוף, והמצב חוזר מהגוף אל המגדל. ההתראה חייבת להגיע תוך 2 שניות באורות עצירה ותוך 5 שניות בשאר העזרים." note="2 ו־5 שניות: נספח 14 של ICAO כרך א', סעיף 8.3, ותקנה 125.">
      {stations.map(([a, b], i) => (
        <g key={a}>
          <Box x={274 - i * 89} y={56} w={78} h={48}>
            <He x={313 - i * 89} y={76} bold>{a}</He>
            <He x={313 - i * 89} y={94} size={10.5} className={soft}>{b}</He>
          </Box>
        </g>
      ))}
      <Path d="M313 56 V36 H50" className={blue} /><Path d="M46 36 V48" className={blue} /><Path d="M50 36 H46" className={blue} /><Head x={46} y={54} to="down" className={blueInk} />
      <He x={180} y={26} bold className={blueInk}>פקודה</He>
      <Path d="M46 104 V126 H313 V114" className={green} /><Head x={313} y={106} to="up" className={greenInk} />
      <He x={180} y={144} bold className={greenInk}>מצב והתראות</He>
      <He x={180} y={170}>עד 2 שניות באורות עצירה, עד 5 שניות בשאר</He>
    </Drawing>
  );
}

/** The parts of the worked load example: lights, their losses, and the cable. */
export function LoadBars({ lamps = 2916, losses = 871, cable = 538 }: { lamps?: number; losses?: number; cable?: number }) {
  const total = lamps + losses + cable;
  const parts = [
    { name: "נורות", w: lamps, fill: "fill-amber-400" },
    { name: "הפסדי שנאים", w: losses, fill: "fill-sky-500" },
    { name: "חום בכבל", w: cable, fill: "fill-rose-500" },
  ];
  let at = 340;
  return (
    <Drawing title="לאן הולך ההספק" width={W} height={132} label={`${parts.map((p) => `${p.name} ${p.w} ואט`).join(", ")}. סך הכול ${total} ואט.`}>
      {parts.map((p, i) => {
        const w = (p.w / total) * 320;
        at -= w;
        return (
          <g key={p.name}>
            <rect x={at} y="24" width={w} height="34" className={`${p.fill} stroke-white dark:stroke-slate-900`} strokeWidth="2" />
            <rect x={336 - i * 112} y="78" width="10" height="10" className={p.fill} />
            <He x={330 - i * 112} y={87} anchor="start">{p.name}</He>
            <En x={330 - i * 112} y={104} anchor="end">{p.w} W</En>
          </g>
        );
      })}
      <En x={180} y={126}>{total} W</En>
    </Drawing>
  );
}

/** The voltage that 10 kVA of signs needs at each step, against what a 15 kVA regulator can give. */
export function ConstantPower() {
  const steps = [6.6, 5.2, 4.1, 3.4, 2.8];
  const max = 4000;
  const y = (v: number) => 200 - (v / max) * 170;
  return (
    <Drawing title="שלטים של 10 kVA על וסת של 15 kVA" width={W} height={246} label={`המתח שהשלטים צריכים בכל דרגה: ${steps.map((a) => `${a} אמפר, ${Math.round(10000 / a)} וולט`).join("; ")}. הווסת נותן עד 2,272 וולט, ולכן בשלוש הדרגות הנמוכות חסר לו מתח.`} note="לפי הדוגמה ב־FAA AC 150/5340-30J, נספח F.2.2. חושב כאן: 10,000 VA חלקי הזרם.">
      <line x1="44" x2="350" y1="200" y2="200" className={line} />
      {steps.map((a, i) => {
        const v = 10000 / a;
        return (
          <g key={a}>
            <rect x={58 + i * 58} y={y(v)} width="38" height={200 - y(v)} className={v > 2272 ? "fill-rose-500" : "fill-emerald-600"} />
            <En x={77 + i * 58} y={y(v) - 5}>{Math.round(v)}</En>
            <En x={77 + i * 58} y={216} className={soft}>{a} A</En>
          </g>
        );
      })}
      <Path d={`M44 ${y(2272)} H350`} dash="6 4" />
      <En x={4} y={y(2272) + 4} anchor="start">2272</En>
      <En x={4} y={16} anchor="start" className={soft}>V</En>
      <He x={200} y={238} className={soft}>הדרגה, מהגבוהה לנמוכה. הקו: המתח המרבי של הווסת</He>
    </Drawing>
  );
}

/** A regulator's reaction to light colours is out of scope here: this only lists the fixtures of a numbered plan. */
export function CircuitPlan() {
  const lights = Array.from({ length: 8 }, (_, i) => ({ x: 82 + i * 36, id: `${i % 2 ? "B" : "A"}-${String(Math.floor(i / 2) + 1).padStart(2, "0")}`, circuit: i % 2 ? "B" : "A", color: (i === 5 ? "off" : "yellow") as LightColor }));
  return (
    <Drawing title="קטע מתוכנית מעגלים" width={W} height={196} label="חדר הווסתים משמאל עם וסת A ווסת B. מכל וסת יוצא כבל ומזין גופים לסירוגין: A-01, B-01, A-02, B-02 וכן הלאה. הגוף B-03 מסומן ככבוי. תא כבלים MH-2 נמצא בין הגוף הרביעי לחמישי." note="שיטת המספור כאן היא דוגמה שלנו. בכל שדה יש שיטה משלו, והיא כתובה במקרא של התוכנית.">
      <Box x={6} y={56} w={44} h={32}><En x={28} y={76} size={12}>CCR A</En></Box>
      <Box x={6} y={108} w={44} h={32}><En x={28} y={128} size={12}>CCR B</En></Box>
      <Path d="M50 72 H352" className={blue} width={2.5} />
      <Path d="M50 124 H352" className={green} width={2.5} dash="9 3" />
      {lights.map((l) => (
        <g key={l.id}>
          <Path d={`M${l.x} 34 V${l.circuit === "A" ? 72 : 124}`} className={l.circuit === "A" ? blue : green} width={1.5} />
          <Lamp x={l.x} y={32} r={7} color={l.color} />
          <En x={l.x} y={16} size={10}>{l.id}</En>
        </g>
      ))}
      <rect x="196" y="62" width="24" height="72" rx="3" className={`fill-none ${line}`} strokeWidth="2" />
      <En x={208} y={150}>MH-2</En>
      <He x={350} y={182} anchor="start" className={soft}>קו מלא: מעגל A. קו מקווקו: מעגל B. ריבוע: תא כבלים</He>
    </Drawing>
  );
}
