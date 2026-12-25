import { bridgeEnergy, capacitorCellEnergy } from "@electricademy/calc";
import { Drawing, En, He } from "../final-project/Diagrams";
import { Mixed } from "../final-project/Mixed";

/** Drawings and the worked example of the article on backup methods (content/articles/backup-power-methods.mdx). */

const line = "stroke-slate-700 dark:stroke-slate-300";
const soft = "fill-slate-600 dark:fill-slate-400";

const MIN = 60;
const HOUR = 3600;
const DAY = 24 * HOUR;

type Kind = "store" | "fuel" | "grid";
/** `from`: seconds until the load is fed (0 = no break). `typical` / `extended`: how long it then holds. */
const METHODS: { name: string; gap: string; from: number; typical: number; extended: number; kind: Kind }[] = [
  { name: "הזנה שנייה עם מתג סטטי", gap: "כמה אלפיות", from: 0.005, typical: 10 * DAY, extended: 10 * DAY, kind: "grid" },
  { name: "אל-פסק VFD (המתנה)", gap: "כ-10 אלפיות", from: 0.01, typical: 10 * MIN, extended: HOUR, kind: "store" },
  { name: "אל-פסק VFI עם מצברים", gap: "ללא הפסקה", from: 0, typical: 15 * MIN, extended: 4 * HOUR, kind: "store" },
  { name: "אל-פסק VFI עם קבלי-על", gap: "ללא הפסקה", from: 0, typical: 30, extended: 3 * MIN, kind: "store" },
  { name: "אל-פסק VFI עם גלגל תנופה", gap: "ללא הפסקה", from: 0, typical: 15, extended: 50, kind: "store" },
  { name: "מערכת אגירה (BESS)", gap: "לפי התכנון", from: 0.02, typical: 4 * HOUR, extended: 8 * HOUR, kind: "store" },
  { name: "No-Break סובבת (DRUPS)", gap: "ללא הפסקה", from: 0, typical: DAY, extended: 10 * DAY, kind: "fuel" },
  { name: "דיזל-גנרטור", gap: "כ-10 שניות", from: 10, typical: DAY, extended: 10 * DAY, kind: "fuel" },
];
const FILL: Record<Kind, string> = {
  store: "fill-brand-600 dark:fill-brand-400",
  fuel: "fill-amber-600 dark:fill-amber-500",
  grid: "fill-slate-500 dark:fill-slate-400",
};

export function BackupTimeline() {
  const [left, right, row] = [14, 346, 38];
  const T0 = 0.002;
  const X = (s: number) => left + (Math.log10(Math.max(s, T0) / T0) / Math.log10((10 * DAY) / T0)) * (right - left);
  const bottom = 26 + METHODS.length * row;
  const ticks: [number, string][] = [[0.01, "10 ms"], [1, "1 s"], [MIN, "1 min"], [HOUR, "1 h"], [DAY, "24 h"]];
  return (
    <Drawing
      title="מתי כל שיטה נכנסת, וכמה זמן היא מחזיקה"
      width={360}
      height={bottom + 30}
      label={`ציר זמן לוגריתמי מרגע נפילת הרשת. ${METHODS.map((m) => `${m.name}: ${m.gap}`).join(". ")}.`}
      note="הציר לוגריתמי. החלק הכהה הוא התחום האופייני, והבהיר הוא מה שאפשר להשיג באגירה גדולה יותר, בעומס חלקי או בתדלוק. ערכים לסדר גודל בלבד; לתכנון משתמשים בנתוני היצרן."
    >
      {ticks.map(([s, text]) => (
        <g key={text}>
          <line x1={X(s)} x2={X(s)} y1="22" y2={bottom} className="stroke-slate-300 dark:stroke-slate-700" strokeDasharray="3 3" />
          <En x={X(s)} y={bottom + 16}>{text}</En>
        </g>
      ))}
      {METHODS.map((m, i) => {
        const y = 26 + i * row;
        return (
          <g key={m.name}>
            <He x={right} y={y + 10} anchor="start" size={12} bold>{m.name}</He>
            <He x={left} y={y + 10} anchor="end" className={soft}>{m.gap}</He>
            <rect x={X(m.from)} y={y + 16} width={X(m.extended) - X(m.from)} height="11" rx="2" className={FILL[m.kind]} opacity="0.35" />
            <rect x={X(m.from)} y={y + 16} width={X(m.typical) - X(m.from)} height="11" rx="2" className={FILL[m.kind]} />
          </g>
        );
      })}
      {([["store", "אגירה", 346], ["fuel", "דלק", 280], ["grid", "רשת", 226]] as const).map(([kind, text, x]) => (
        <g key={kind}>
          <rect x={x - 10} y="4" width="10" height="10" rx="2" className={FILL[kind]} />
          <He x={x - 15} y={13} anchor="start">{text}</He>
        </g>
      ))}
    </Drawing>
  );
}

const Box = ({ x, y, w = 58, text }: { x: number; y: number; w?: number; text: string }) => (
  <g>
    <rect x={x} y={y - 15} width={w} height="30" rx="5" className={`fill-slate-100 dark:fill-slate-800 ${line}`} strokeWidth="1.5" />
    <He x={x + w / 2} y={y + 4} size={12}>{text}</He>
  </g>
);

/** Single-line sketches of the three classes of static UPS, with the path of the power while the mains is healthy. */
export function UpsTopologies() {
  const main = "fill-none stroke-brand-600 dark:stroke-brand-400";
  const aux = "fill-none stroke-slate-500 dark:stroke-slate-400";
  return (
    <Drawing
      title="שלושת הסוגים של אל-פסק סטטי"
      width={360}
      height={424}
      label="שלושה תרשימים. VFD: הרשת מזינה את העומס דרך מתג, והמצבר והממיר מחכים בצד. VI: הרשת עוברת דרך ויסות מתח, והממיר מחובר במקביל. VFI: כל ההספק עובר דרך מיישר וממיר, המצבר מחובר ביניהם, ויש מעקף."
      note="הקו העבה הוא הדרך של ההספק כשהרשת תקינה. משמאל לימין: מהרשת אל העומס."
    >
      <He x={350} y={18} anchor="start" size={13} bold>VFD, המתנה (Offline)</He>
      <path d="M62 50 H298" className={main} strokeWidth="4" />
      <path d="M62 98 H222 V50" className={aux} strokeWidth="1.5" strokeDasharray="5 4" />
      <Box x={4} y={50} text="רשת" />
      <Box x={193} y={50} text="מתג" />
      <Box x={298} y={50} text="עומס" />
      <Box x={40} y={98} text="מצבר" />
      <Box x={128} y={98} text="ממיר" />

      <line x1="4" x2="356" y1="128" y2="128" className="stroke-slate-300 dark:stroke-slate-700" />
      <He x={350} y={150} anchor="start" size={13} bold>VI, אינטראקטיבי (Line-Interactive)</He>
      <path d="M62 182 H298" className={main} strokeWidth="4" />
      <path d="M98 230 H266 V182" className={aux} strokeWidth="1.5" />
      <Box x={4} y={182} text="רשת" />
      <Box x={82} y={182} text="מתג" />
      <Box x={160} y={182} w={84} text="ויסות מתח" />
      <Box x={298} y={182} text="עומס" />
      <Box x={40} y={230} text="מצבר" />
      <Box x={128} y={230} w={84} text="ממיר דו-כיווני" />

      <line x1="4" x2="356" y1="260" y2="260" className="stroke-slate-300 dark:stroke-slate-700" />
      <He x={350} y={282} anchor="start" size={13} bold>VFI, המרה כפולה (Online)</He>
      <path d="M33 352 V310 H327 V352" className={aux} strokeWidth="1.5" strokeDasharray="5 4" />
      <path d="M62 352 H298" className={main} strokeWidth="4" />
      <path d="M180 352 V400" className={aux} strokeWidth="1.5" />
      <Box x={4} y={352} text="רשת" />
      <Box x={90} y={352} text="מיישר" />
      <Box x={212} y={352} text="ממיר" />
      <Box x={298} y={352} text="עומס" />
      <Box x={138} y={310} w={84} text="מעקף סטטי" />
      <Box x={151} y={402} text="מצבר" />
    </Drawing>
  );
}

const EXAMPLE = { kw: 400, efficiency: 0.95 };
/** Assumed cell: 3000 F, 2.7 V, used down to half its voltage. */
const CELL = capacitorCellEnergy({ farads: 3000, ratedVoltage: 2.7, minVoltage: 1.35 });
/** Assumed specific consumption of a medium diesel set near its working load (litres per kWh). */
const LITRES_PER_KWH = 0.27;

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v < 10 ? 1 : 0 });
const approx = (v: number, step: number) => (Math.round(v / step) * step).toLocaleString("en-US");

export function BackupEnergyExample() {
  const rows = [
    { text: "15 שניות, עד שהגנרטור מקבל עומס", seconds: 15 },
    { text: "10 דקות, לכיבוי מסודר או לניסיון התנעה נוסף", seconds: 10 * MIN },
    { text: "4 שעות", seconds: 4 * HOUR },
    { text: "24 שעות", seconds: DAY },
  ];
  return (
    <figure className="lesson-widget my-6">
      <figcaption className="mb-2 text-sm font-bold">
        <Mixed text={`כמה אנרגיה צריך לעומס של ${EXAMPLE.kw} kW`} />
      </figcaption>
      <div role="group" aria-label="טבלת אנרגיה לפי משך הגיבוי" tabIndex={0} className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
        <table className="w-full text-sm [&_:is(td,th)]:border-b [&_:is(td,th)]:border-slate-200 [&_:is(td,th)]:px-3 [&_:is(td,th)]:py-2 [&_:is(td,th)]:text-start dark:[&_:is(td,th)]:border-slate-800">
          <thead>
            <tr>
              <th scope="col">משך</th>
              <th scope="col">אנרגיה מהאגירה</th>
              <th scope="col">תאי קבל-על</th>
              <th scope="col">או סולר</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ text, seconds }) => {
              const kwh = bridgeEnergy({ ...EXAMPLE, seconds });
              const litres = ((EXAMPLE.kw * seconds) / HOUR) * LITRES_PER_KWH;
              return (
                <tr key={seconds}>
                  <th scope="row" className="font-medium">{text}</th>
                  <td className="whitespace-nowrap"><bdi dir="ltr">{fmt(kwh)} kWh</bdi></td>
                  <td>{seconds <= 10 * MIN ? <Mixed text={`כ-${approx((kwh * 1000) / CELL, 10)}`} /> : "לא מעשי"}</td>
                  <td>{seconds >= HOUR ? <Mixed text={`כ-${approx(litres, 10)} ליטר`} /> : "לא רלוונטי"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
        <Mixed
          text={`הנחות לדוגמה: נצילות ממיר ${EXAMPLE.efficiency * 100}%; תא של 3000 F ו-2.7 V שנפרק עד חצי מהמתח, כלומר ${CELL.toFixed(1)} Wh שמישים בתא; צריכת סולר של ${LITRES_PER_KWH} ליטר לכל kWh. בלי רזרבה להזדקנות, לטמפרטורה ולעומק פריקה, ולכן מערכת אמיתית גדולה יותר.`}
        />
      </p>
    </figure>
  );
}
