import type { ReactNode } from "react";
import { Drawing, En, He } from "./Diagrams";

/** Drawings that show what a lesson describes in words. All are 360 wide, so their text stays readable on a phone. */

const W = 360;
const line = "stroke-slate-700 dark:stroke-slate-300";
const red = "stroke-rose-700 dark:stroke-rose-400";
const blue = "stroke-brand-700 dark:stroke-brand-300";
const green = "stroke-emerald-700 dark:stroke-emerald-400";
const redInk = "fill-rose-800 dark:fill-rose-300";
const blueInk = "fill-brand-800 dark:fill-brand-200";
const greenInk = "fill-emerald-800 dark:fill-emerald-300";
const soft = "fill-slate-600 dark:fill-slate-400";
const grid = "stroke-slate-200 dark:stroke-slate-700";
const panel = "fill-slate-100 dark:fill-slate-800";

const Arrow = ({ d, className, id }: { d: string; className: string; id: string }) => (
  <>
    <defs>
      <marker id={id} viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M0 0 L8 4 L0 8 z" className="fill-slate-700 dark:fill-slate-300" />
      </marker>
    </defs>
    <path d={d} className={`fill-none ${className}`} strokeWidth="2.5" markerEnd={`url(#${id})`} />
  </>
);

/** The building's metal services, each on its own conductor to the equalisation bar, and the bar to the foundation. */
export function EarthingSection() {
  const services = ["צנרת מים", "צנרת קירור", "קונסטרוקציה", "תעלות", "הלוח הראשי"];
  return (
    <Drawing title="פס השוואת הפוטנציאלים" width={W} height={250} label="חמישה חיבורים נפרדים מגיעים אל פס השוואת הפוטנציאלים: צנרת מים, צנרת קירור, קונסטרוקציה, תעלות ומוליך ההארקה של הלוח הראשי. מהפס יורד מוליך אל הארקת היסוד שבתוך יסודות המבנה.">
      {services.map((s, i) => {
        const x = 40 + i * 70;
        return (
          <g key={s}>
            <rect x={x - 32} y="14" width="64" height="38" rx="5" className={`${panel} ${line}`} strokeWidth="1.5" />
            {s.split(" ").map((w, k, all) => (
              <He key={w} x={x} y={all.length === 1 ? 37 : 30 + k * 14}>{w}</He>
            ))}
            <path d={`M${x} 52 V112`} className={`fill-none ${green}`} strokeWidth="2.5" />
            <circle cx={x} cy="116" r="3.5" className="fill-white dark:fill-slate-900" />
          </g>
        );
      })}
      <rect x="20" y="110" width="320" height="12" rx="2" className="fill-amber-600" />
      {services.map((s, i) => <circle key={s} cx={40 + i * 70} cy="116" r="3" className="fill-white" />)}
      <He x={250} y={140} bold size={12}>פס השוואת הפוטנציאלים</He>
      <path d="M120 122 V200" className={`fill-none ${green}`} strokeWidth="3" />
      <path d="M10 160 H350" className={`fill-none ${line}`} strokeWidth="1.5" strokeDasharray="6 4" />
      <He x={345} y={154} anchor="start" className={soft}>פני הקרקע</He>
      <rect x="30" y="190" width="300" height="26" className="fill-slate-300 dark:fill-slate-700" />
      <path d="M36 203 H324" className={`fill-none ${green}`} strokeWidth="3" />
      <He x={180} y={234} bold size={12}>הארקת היסוד, בתוך הבטון</He>
    </Drawing>
  );
}

/** What someone touching the pump feels, without and with local bonding. */
export function TouchVoltage() {
  const person = (x: number, y: number) => (
    <g className={`fill-none ${line}`} strokeWidth="2.5">
      <circle cx={x} cy={y} r="8" />
      <path d={`M${x} ${y + 8} V${y + 36} M${x} ${y + 36} L${x - 9} ${y + 58} M${x} ${y + 36} L${x + 9} ${y + 58} M${x} ${y + 18} L${x + 32} ${y + 14}`} />
    </g>
  );
  const scene = (y: number, title: string, value: string, bonded: boolean) => (
    <g>
      <He x={345} y={y + 14} anchor="start" bold size={12}>{title}</He>
      {person(205, y + 34)}
      <rect x="238" y={y + 34} width="74" height="58" rx="6" className={`${panel} ${line}`} strokeWidth="2" />
      <He x={275} y={y + 60} bold>המשאבה</He>
      <En x={275} y={y + 78} size={12} className={redInk}>136 V</En>
      <path d={`M150 ${y + 93} H340`} className={bonded ? green : line} strokeWidth="4" />
      {bonded && <path d={`M300 ${y + 92} V${y + 108} H170 V${y + 95}`} className={`fill-none ${green}`} strokeWidth="2.5" />}
      <He x={150} y={y + 112} anchor="start" className={bonded ? greenInk : soft}>{bonded ? "רצפה מחוברת לפס" : "רצפה, קרוב ל-0"}</He>
      <He x={80} y={y + 50} size={11}>ההפרש על האדם</He>
      {value ? <En x={80} y={y + 74} size={16} className={redInk}>{value}</En> : <He x={80} y={y + 74} size={15} bold className={greenInk}>קטן בהרבה</He>}
    </g>
  );
  return (
    <Drawing title="מי שנוגע במשאבה בזמן התקלה" width={W} height={270} label="בלי השוואת פוטנציאלים מקומית הגוף ב-136 וולט והרצפה קרוב לאפס, וההפרש על האדם עד 136 וולט. עם השוואת פוטנציאלים הרצפה מחוברת לאותו פס כמו המשאבה, וההפרש קטן בהרבה." note="136 V הוא המתח ביחס ללוח הראשי. ההפרש המדויק על האדם תלוי ברצפה ובנעליים.">
      {scene(4, "בלי השוואה מקומית", "≤ 136 V", false)}
      <line x1="15" x2="345" y1="132" y2="132" className={grid} />
      {scene(142, "עם פס השוואה בבית המשאבות", "", true)}
    </Drawing>
  );
}

function Axes({ x, y, xUnit, yUnit }: { x: { at: number; text: string }[]; y: { at: number; text: string }[]; xUnit: ReactNode; yUnit: ReactNode }) {
  return (
    <>
      {y.map((t) => (
        <g key={t.text}>
          <line x1="44" x2="348" y1={t.at} y2={t.at} className={grid} />
          <En x={40} y={t.at + 4} anchor="end" size={11} className={soft}>{t.text}</En>
        </g>
      ))}
      {x.map((t) => (
        <En key={t.text} x={t.at} y={224} size={11} className={soft}>{t.text}</En>
      ))}
      <line x1="44" x2="348" y1="208" y2="208" className={line} strokeWidth="1.5" />
      <En x={348} y={240} anchor="end" size={11} className={soft}>{xUnit}</En>
      <En x={40} y={14} anchor="end" size={11} className={soft}>{yUnit}</En>
    </>
  );
}

/** The mill's current over time: star-delta with a change-over after 10 s, against a soft starter. */
export function StarDeltaCurrent() {
  const X = (s: number) => 44 + s * 10;
  const Y = (a: number) => 208 - (a / 800) * 186;
  return (
    <Drawing title="הזרם בהתנעת המטחנה" width={W} height={246} label="בכוכב־משולש הזרם 228 אמפר במשך 10 שניות, ואז קופץ ל-684 אמפר עם המעבר למשולש. במתנע רך הזרם מוגבל ל-391 אמפר במשך 20 שניות. בסוף שניהם יורדים לזרם הנקוב, 97.7 אמפר." note="קווי הירידה בסוף ההתנעה משורטטים בקירוב.">
      <Axes x={[0, 10, 20, 30].map((s) => ({ at: X(s), text: String(s) }))} y={[0, 200, 400, 600, 800].map((a) => ({ at: Y(a), text: String(a) }))} xUnit="s" yUnit="A" />
      <path d={`M${X(0)} ${Y(391)} H${X(20)} L${X(21)} ${Y(97.7)} H${X(30)}`} className={`fill-none ${blue}`} strokeWidth="3" />
      <path d={`M${X(0)} ${Y(228)} H${X(10)} V${Y(684)} H${X(12.5)} L${X(14)} ${Y(97.7)} H${X(30)}`} className={`fill-none ${red}`} strokeWidth="3" strokeDasharray="7 4" />
      <En x={X(13.4)} y={Y(684) + 2} anchor="start" size={13} className={redInk}>684 A</En>
      <He x={X(29.5)} y={Y(684) + 18} anchor="start" size={12} className={redInk}>המעבר למשולש</He>
      <En x={X(21)} y={Y(391) + 4} anchor="start" size={13} className={blueInk}>391 A</En>
      <He x={X(29.5)} y={Y(391) + 20} anchor="start" size={12} className={blueInk}>מתנע רך</He>
      <En x={X(1)} y={Y(228) + 16} anchor="start" size={12} className={redInk}>228 A</En>
      <He x={X(8.5)} y={Y(228) + 16} size={12} anchor="start" className={redInk}>כוכב</He>
    </Drawing>
  );
}

/** Section of the transformer room: air in low on the cool side, out high on the other. */
export function RoomAirflow() {
  return (
    <Drawing title="מסלול האוויר בחדר השנאי" width={W} height={226} label="חתך בחדר: אוויר של 35 מעלות נכנס בפתח נמוך מצד ימין, עובר סביב השנאי ומתחמם, ויוצא במפוח בפתח גבוה בצד שמאל ב-40 מעלות לכל היותר.">
      <path d="M60 78 V200 H300 V186 M300 150 V24 H60 V42" className={`fill-none ${line}`} strokeWidth="4" />
      <rect x="140" y="110" width="82" height="88" rx="4" className={`${panel} ${line}`} strokeWidth="2" />
      <He x={181} y={150} bold size={12}>השנאי</He>
      <En x={181} y={170} size={12} className={redInk}>13.8 kW</En>
      <Arrow id="air-in" d="M345 168 H236" className={blue} />
      <Arrow id="air-out" d="M200 100 C185 62 140 60 70 60" className={red} />
      <circle cx="60" cy="60" r="15" className={`fill-white dark:fill-slate-900 ${line}`} strokeWidth="2" />
      <path d="M50 60 H70 M60 50 V70" className={line} strokeWidth="2" />
      <En x={330} y={142} size={13} className={blueInk}>35°C</En>
      <He x={330} y={206} size={11}>כניסה</He>
      <He x={330} y={219} size={11}>נמוכה</He>
      <En x={24} y={40} size={13} className={redInk}>40°C</En>
      <He x={26} y={94} size={11}>מפוח,</He>
      <He x={26} y={107} size={11}>גבוה</He>
      <En x={180} y={48} size={12}>9000 m³/h</En>
    </Drawing>
  );
}

/** The same surge arrester with short and long leads: what reaches the busbars. */
export function SurgeLeads() {
  const one = (x: number, lead: number, total: string, ok: boolean) => {
    const drop = lead * 60;
    return (
      <g>
        <path d={`M${x - 60} 30 H${x + 60}`} className={line} strokeWidth="4" />
        <path d={`M${x} 30 V${50 + drop / 2} M${x} ${86 + drop / 2} V${106 + drop}`} className={red} strokeWidth="3" />
        <rect x={x - 15} y={50 + drop / 2} width="30" height="36" rx="3" className={`fill-white dark:fill-slate-900 ${line}`} strokeWidth="2" />
        <En x={x} y={73 + drop / 2} size={10}>SPD</En>
        <path d={`M${x - 60} ${106 + drop} H${x + 60}`} className={green} strokeWidth="4" />
        <En x={x + 20} y={73 + drop / 2} anchor="start" size={11}>1.5 kV</En>
        <En x={x} y={190} size={12}>{`1.5 + ${Number((lead * 1.25).toFixed(3))}`}</En>
        <En x={x} y={210} size={15} className={ok ? greenInk : redInk}>{total}</En>
        <He x={x} y={228} size={12} bold className={ok ? greenInk : redInk}>{ok ? "✓ הבקר מוגן" : "✕ הבקר לא מוגן"}</He>
      </g>
    );
  };
  return (
    <Drawing title="אותו מגן, מוליכים שונים" width={W} height={236} label="מגן מתח יתר עם רמת הגנה של 1.5 קילו־וולט. עם מוליכים של חצי מטר יחד המתח בלוח 2.125 קילו־וולט, והבקר שעומד ב-2.5 מוגן. עם מטר שלם המתח 2.75 קילו־וולט, והבקר לא מוגן.">
      <He x={90} y={18} bold size={12}>מוליכים: חצי מטר</He>
      <He x={270} y={18} bold size={12}>מוליכים: מטר</He>
      {one(90, 0.5, "2.125 kV", true)}
      {one(270, 1, "2.75 kV", false)}
    </Drawing>
  );
}

/** Where the 30.5 kA come from: the impedances in series, and the motors beside them. */
export function FaultChain() {
  const box = (y: number, name: string, value: string) => (
    <g>
      <rect x="112" y={y} width="118" height="42" rx="6" className={`${panel} ${line}`} strokeWidth="2" />
      <He x={171} y={y + 17} bold size={12}>{name}</He>
      <En x={171} y={y + 34} size={12}>{value}</En>
    </g>
  );
  return (
    <Drawing title="מאיפה מגיע זרם הקצר" width={W} height={250} label="הרשת, 0.35 מיליאוהם, והשנאי, 9.69 מיליאוהם, מחוברים בטור ונותנים 25.3 קילואמפר בלוח הראשי. המנועים מוסיפים 5.2 קילואמפר, ויחד 30.5.">
      {box(8, "הרשת", "0.35 mΩ")}
      <path d="M171 50 V72" className={line} strokeWidth="2.5" />
      {box(72, "השנאי", "9.69 mΩ")}
      <Arrow id="chain-t" d="M171 114 V172" className={red} />
      <En x={164} y={142} anchor="end" size={13} className={redInk}>25.3 kA</En>
      <rect x="262" y="72" width="88" height="42" rx="6" className={`${panel} ${line}`} strokeWidth="2" />
      <He x={306} y={98} bold size={12}>המנועים</He>
      <Arrow id="chain-m" d="M306 114 V172" className={red} />
      <En x={299} y={142} anchor="end" size={13} className={redInk}>5.2 kA</En>
      <path d="M30 180 H350" className={line} strokeWidth="6" />
      <He x={100} y={202} bold size={12}>הלוח הראשי</He>
      <path d="M200 183 l-8 18 h14 l-9 20" className="fill-none stroke-amber-600" strokeWidth="3" />
      <En x={222} y={214} anchor="start" size={16} className={redInk}>30.5 kA</En>
      <He x={104} y={34} anchor="start" size={11} className={soft}>כמעט זניחה</He>
      <He x={104} y={98} anchor="start" size={11} className={soft}>קובע את התוצאה</He>
      <He x={180} y={242} size={11} className={soft}>חיבור העכבות הוא וקטורי, לכן יחד 10.04 ולא בדיוק הסכום</He>
    </Drawing>
  );
}

/** Fault current of the generator falling through the setting of the feeder's breaker during its delay. */
export function GeneratorDecay() {
  const X = (s: number) => 44 + (s / 0.6) * 300;
  const Y = (a: number) => 208 - (a / 7000) * 186;
  const current = (t: number) => 2165 + (3610 - 2165) * Math.exp(-t / 0.12) + (6017 - 3610) * Math.exp(-t / 0.02);
  const d = Array.from({ length: 61 }, (_, i) => i / 100).map((t, i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(current(t)).toFixed(1)}`).join(" ");
  return (
    <Drawing title="זרם הקצר של הגנרטור מול המפסק של ל-1" width={W} height={246} label="הזרם מתחיל ב-6 קילואמפר ויורד ל-2165 אמפר. הכיול של המפסק הוא 2835 אמפר, ועם הסטייה עד 3402 אמפר. בזמן ההשהיה של 0.1 שנייה הזרם יורד לתוך תחום הסטייה ואחר כך מתחתיו, ולכן הניתוק לא ודאי." note="צורת הירידה להמחשה. הערכים בהתחלה ובסוף הם של הדוגמה, וקצב הירידה מגיע מדף הנתונים של הגנרטור.">
      <Axes x={[0, 0.1, 0.2, 0.4, 0.6].map((s) => ({ at: X(s), text: String(s) }))} y={[0, 2000, 4000, 6000].map((a) => ({ at: Y(a), text: String(a) }))} xUnit="s" yUnit="A" />
      <rect x="44" y={Y(3402)} width="300" height={Y(2268) - Y(3402)} className="fill-brand-100 dark:fill-brand-950" />
      <line x1="44" x2="344" y1={Y(2835)} y2={Y(2835)} className={blue} strokeWidth="2.5" strokeDasharray="7 4" />
      <line x1={X(0.1)} x2={X(0.1)} y1="22" y2="208" className="stroke-amber-600" strokeWidth="1.5" strokeDasharray="3 3" />
      <path d={d} className={`fill-none ${red}`} strokeWidth="3" />
      <He x={340} y={Y(3402) - 24} anchor="start" size={12} className={blueInk}>הכיול, עם סטייה של 20%</He>
      <En x={340} y={Y(3402) - 8} anchor="end" size={12} className={blueInk}>2835 A</En>
      <En x={340} y={Y(2165) + 18} anchor="end" size={13} className={redInk}>2165 A</En>
      <En x={X(0.02)} y={Y(6000) + 2} anchor="start" size={12} className={redInk}>6.0 kA</En>
      <He x={X(0.1) + 134} y={198} anchor="start" size={12}>סוף ההשהיה, 0.1 שנייה</He>
    </Drawing>
  );
}
