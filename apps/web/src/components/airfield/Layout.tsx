import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, grid, Head, Lamp, line, panel, Path, pavement, Pin, red, redInk, soft, W, type LightColor } from "./base";

/** Drawings of what the pilot sees: runway, approach and taxiway lights, signs and PAPI. None is to scale. */

/** The last 900 m of a runway seen from above: centre line and edge colours. */
export function RunwayEnd({ rules = "icao" }: { rules?: "icao" | "faa" }) {
  const x = (toEnd: number) => 30 + (1 - toEnd / 1200) * 300;
  const caution = rules === "icao" ? 600 : 610;
  const cl = Array.from({ length: 24 }, (_, i) => 1175 - i * 50);
  const clColor = (d: number, i: number): LightColor => (d > 900 ? "white" : d > 300 ? (i % 2 ? "white" : "red") : "red");
  const edges = Array.from({ length: 12 }, (_, i) => 1150 - i * 100);
  return (
    <Drawing title={`סוף המסלול, ${rules === "icao" ? "לפי ICAO והתקנות בישראל" : "לפי FAA"}`} width={W} height={214} label={`מבט מלמעלה על 1,200 המטרים האחרונים של המסלול, כשהמטוס מתקדם ימינה. הציר לבן עד 900 מטר מהסוף, אדום ולבן לסירוגין עד 300 מטר, ואז אדום. אורות השפה צהובים ב-${caution} המטרים האחרונים. בסוף המסלול שורה אדומה.`} note={rules === "icao" ? "במסלול קצר הקטע הצהוב הוא שליש מהאורך, אם זה פחות מ־600 m. נספח 14 כרך א', 5.3.9.7 ו־5.3.12.7; תקנות 103 ו־107." : "במסלול קצר הקטע הצהוב הוא חצי מהאורך, אם זה פחות מ־2,000 ft (610 m). AC 150/5340-30J, 2.3.1.1.2 ו־3.3.1.2."}>
      <rect x="30" y="60" width="300" height="76" className={pavement} />
      {edges.map((d) => [56, 140].map((y) => <Lamp key={`${d}-${y}`} x={x(d)} y={y} r={4.5} color={d <= caution ? "yellow" : "white"} />))}
      {cl.map((d, i) => <Lamp key={d} x={x(d)} y={98} r={3.6} color={clColor(d, i)} />)}
      {[64, 78, 92, 106, 120, 134].map((y) => <Lamp key={y} x={334} y={y} r={4} color="red" />)}
      <Path d="M50 80 H92" className={blue} /><Head x={96} y={80} to="right" className={blueInk} />
      {[900, 600, 300, 0].map((d) => (
        <g key={d}>
          <Path d={`M${x(d)} 148 V164`} className={line} width={1.5} />
          <En x={x(d)} y={178}>{d} m</En>
        </g>
      ))}
      <He x={180} y={200} className={soft}>המרחק עד סוף המסלול</He>
      <He x={345} y={24} anchor="start" bold>צהוב בשפה: {rules === "icao" ? "600 m או שליש, הקצר" : "610 m או חצי, הקצר"}</He>
      <He x={345} y={42} anchor="start" className={soft}>כיוון ההמראה והריצה: ימינה</He>
    </Drawing>
  );
}

/** Approach lights from above, threshold at the top. */
export function ApproachPlan({ type }: { type: "simple" | "cat1" | "cat2" }) {
  const length = type === "simple" ? 420 : 900;
  const y = (d: number) => 52 + (d / 900) * 270;
  const cx = 150;
  const row = (d: number, half: number, n: number, color: LightColor = "white") => Array.from({ length: n }, (_, i) => <Lamp key={`${d}-${i}`} x={cx - half + (n === 1 ? half : (i * 2 * half) / (n - 1))} y={y(d)} r={type === "simple" ? 3 : 2.3} color={color} />);
  const step = type === "simple" ? 60 : 30;
  const stations = Array.from({ length: length / step }, (_, i) => (i + 1) * step);
  const title = { simple: "גישה פשוטה", cat1: "גישה לקטגוריה I, עם קבוצות אורות", cat2: "גישה לקטגוריה II ו־III" }[type];
  const label = {
    simple: "אורות גישה פשוטים: 420 מטר על קו הציר, אור כל 60 מטר, וקורת רוחב אחת ב-300 מטר.",
    cat1: "אורות גישה לקטגוריה 1: 900 מטר, קבוצת אורות כל 30 מטר, וקורת רוחב ב-300 מטר.",
    cat2: "אורות גישה לקטגוריה 2 ו-3: 900 מטר, קבוצות אורות כל 30 מטר, קורות רוחב ב-150 וב-300 מטר, ושורות צד אדומות עד 270 מטר.",
  }[type];
  return (
    <Drawing title={title} width={W} height={type === "simple" ? 216 : 352} label={label} note={{ simple: "נספח 14 כרך א', 5.3.4.2 עד 5.3.4.5; תקנה 95.", cat1: "נספח 14 כרך א', 5.3.4.10 עד 5.3.4.19; תקנה 97.", cat2: "נספח 14 כרך א', 5.3.4.22 עד 5.3.4.37; תקנה 98. לא בקנה מידה לרוחב." }[type]}>
      <rect x={cx - 48} y="4" width="96" height="36" className={pavement} />
      {Array.from({ length: 11 }, (_, i) => <Lamp key={i} x={cx - 48 + i * 9.6} y={42} r={3.2} color="green" />)}
      <He x={350} y={26} anchor="start" bold>הסף</He>
      {stations.map((d) => (type === "simple" ? row(d, 0, 1) : row(d, 9, 4)))}
      {row(300, type === "simple" ? 40 : 46, 11)}
      {type === "cat2" && (
        <>
          {[14, 19, 24].flatMap((k) => [-k, k]).map((k) => <Lamp key={k} x={cx + k} y={y(150)} r={2.3} />)}
          {stations.filter((d) => d <= 270).map((d) => [-1, 1].map((s) => [0, 5, 10].map((k) => <Lamp key={`${d}${s}${k}`} x={cx + s * (30 + k)} y={y(d)} r={2.3} color="red" />)))}
        </>
      )}
      {(type === "simple" ? [300, 420] : type === "cat2" ? [150, 270, 300, 900] : [300, 900]).map((d) => (
        <g key={d}>
          <Path d={`M212 ${y(d)} H232`} className={line} width={1.5} />
          <En x={238} y={y(d) + (d === 270 ? 0 : d === 300 && type === "cat2" ? 8 : 4)} anchor="start">{d} m</En>
        </g>
      ))}
      {type === "cat2" && <He x={350} y={y(210)} anchor="start" className={redInk} bold>שורות צד</He>}
      <He x={350} y={y(300) + 22} anchor="start" className={soft}>קורת רוחב</He>
    </Drawing>
  );
}

/** An exit taxiway with its centre line, and a holding position with stop bar and guard lights. */
export function TaxiwayPlan() {
  const curve = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    const at = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c;
    return [at(60, 200, 210), at(62, 62, 190)] as const;
  });
  return (
    <Drawing title="יציאה מהמסלול ועמדת המתנה" width={W} height={250} label="המסלול למעלה. מהציר שלו יוצאת עקומה של אורות ירוק וצהוב לסירוגין אל מסלול ההסעה. בעמדת ההמתנה שורת אורות אדומים לרוחב, אורות הגנה צהובים בשני הצדדים, ומשם אורות ציר ירוקים. שפת ההסעה כחולה.">
      <rect x="10" y="30" width="340" height="60" className={pavement} />
      <rect x="180" y="90" width="60" height="156" className={pavement} />
      {Array.from({ length: 9 }, (_, i) => <Lamp key={i} x={26 + i * 38} y={58} r={3.4} color="white" />)}
      {curve.map(([x, y], i) => <Lamp key={i} x={x} y={y} r={4} color={i % 2 ? "yellow" : "green"} />)}
      {[214, 230, 244].map((y) => <Lamp key={y} x={210} y={y} r={4} color="green" />)}
      {[186, 198, 210, 222, 234].map((x) => <Lamp key={x} x={x} y={200} r={4.2} color="red" />)}
      {[[160, 200], [170, 200], [250, 200], [260, 200]].map(([x, y]) => <Lamp key={x} x={x!} y={y!} r={4.5} color="yellow" />)}
      {[110, 140, 170, 228].map((y) => [176, 244].map((x) => <Lamp key={`${x}${y}`} x={x} y={y} r={3.6} color="blue" />))}
      <Pin x={110} y={78} n={1} /><Pin x={286} y={200} n={2} /><Pin x={140} y={200} n={3} /><Pin x={262} y={140} n={4} /><Pin x={190} y={232} n={5} />
      <He x={345} y={20} anchor="start" bold>המסלול</He>
      <He x={345} y={234} anchor="start" className={soft}>מסלול הסעה</He>
    </Drawing>
  );
}

/** The three families of signs. */
export function SignShapes() {
  const signs = [
    { bg: "fill-red-600", ink: "fill-white", text: "09-27", name: "חובה", what: "עצרו, כאן מסלול" },
    { bg: "fill-slate-950", ink: "fill-yellow-300", text: "A", name: "מיקום", what: "אתם כאן" },
    { bg: "fill-yellow-300", ink: "fill-slate-950", text: "B →", name: "מידע וכיוון", what: "לשם מגיעים מכאן" },
  ];
  return (
    <Drawing title="הצבע קודם למילים" width={W} height={128} label="שלושה שלטים: לבן על אדום הוא שלט חובה, צהוב על שחור הוא שלט מיקום, ושחור על צהוב הוא שלט מידע וכיוון.">
      {signs.map((s, i) => (
        <g key={s.name}>
          <rect x={250 - i * 118} y="14" width="100" height="44" rx="3" className={`${s.bg} ${i === 1 ? "stroke-yellow-300" : "stroke-slate-700"}`} strokeWidth="2" />
          <text x={300 - i * 118} y="45" textAnchor="middle" fontSize="24" fontWeight="700" className={s.ink}>{s.text}</text>
          <He x={300 - i * 118} y={82} bold size={12}>{s.name}</He>
          <He x={300 - i * 118} y={102} className={soft}>{s.what}</He>
        </g>
      ))}
    </Drawing>
  );
}

const PAPI = [
  { unit: "D", deg: 3.5, text: "3°30′" },
  { unit: "C", deg: 3 + 1 / 6, text: "3°10′" },
  { unit: "B", deg: 2 + 5 / 6, text: "2°50′" },
  { unit: "A", deg: 2.5, text: "2°30′" },
];
/** The four transition angles, and what the pilot sees in each sector. Angles are stretched. */
export function PapiBeams() {
  const y = (deg: number) => 160 - (deg - 3) * 170;
  const sectors = [
    { at: 3.72, reds: 0, text: "גבוה מדי" },
    { at: 3.33, reds: 1, text: "מעט גבוה" },
    { at: 3, reds: 2, text: "בנתיב" },
    { at: 2.67, reds: 3, text: "מעט נמוך" },
    { at: 2.28, reds: 4, text: "נמוך מדי" },
  ];
  return (
    <Drawing title="ארבע זוויות, חמש תמונות" width={W} height={312} label="מימין היחידות. קווי המעבר בין לבן לאדום הם ב-3 מעלות ו-30 דקות, 3 ו-10, 2 ו-50, ו-2 ו-30. מעל כולם הטייס רואה ארבעה אורות לבנים, בנתיב שניים ושניים, ומתחת לכולם ארבעה אדומים." note="לנתיב של 3°: נספח 14 כרך א', איורים 5-19 ו־5-20, וגם AC 150/5340-30J, טבלה 7-2. הזוויות מוגזמות בשרטוט.">
      {PAPI.map((p) => (
        <g key={p.unit}>
          <Path d={`M330 160 L132 ${y(p.deg)}`} className={blue} width={1.5} />
          <En x={128} y={y(p.deg) + 4} anchor="end">{p.unit} {p.text}</En>
        </g>
      ))}
      <rect x="326" y="150" width="22" height="20" rx="3" className={`${panel} ${line}`} strokeWidth="1.5" />
      <He x={337} y={188}>PAPI</He>
      {sectors.map((s) => (
        <g key={s.at}>
          {[0, 1, 2, 3].map((i) => <Lamp key={i} x={146 + i * 13} y={y(s.at)} r={5} color={i >= 4 - s.reds ? "red" : "white"} />)}
          <He x={62} y={y(s.at) + 4} bold={s.reds === 2} className={s.reds === 4 ? redInk : soft}>{s.text}</He>
        </g>
      ))}
    </Drawing>
  );
}

/** Aiming tolerance against the band in which the tilt switch acts, in minutes of arc. */
export function PapiTolerance() {
  const x = (m: number) => 170 + m * 3.6;
  return (
    <Drawing title="מה המתג רואה, ומה הוא לא רואה" width={W} height={178} label="סרגל של סטייה בדקות קשת. בכיוון ראשוני מותר עד 2 דקות לכל צד, בשירות עד 6 דקות לכל צד. מתג ההטיה פועל רק סביב 15 דקות כלפי מטה או 30 דקות כלפי מעלה. בין לבין היחידה דולקת אף שהיא מחוץ לסטייה המותרת." note="סטיות: FAA AC 150/5340-26C, טבלה A-7. מתג ההטיה: AC 150/5345-28H, סעיף 3.2.5.">
      <rect x={x(-15)} y="60" width={x(30) - x(-15)} height="34" className="fill-amber-300 dark:fill-amber-700" />
      <rect x={x(-6)} y="60" width={x(6) - x(-6)} height="34" className="fill-emerald-500" />
      <rect x={x(-2)} y="60" width={x(2) - x(-2)} height="34" className="fill-emerald-800" />
      <Path d={`M10 94 H350`} />
      {[-15, -6, 6, 30].map((m) => (
        <g key={m}>
          <Path d={`M${x(m)} 94 V102`} width={1.5} />
          <En x={x(m)} y={118}>{m > 0 ? "+" : "−"}{Math.abs(m)}′</En>
        </g>
      ))}
      <He x={x(18)} y={81} className="fill-slate-900 dark:fill-white" bold>דולק, לא תקין</He>
      <He x={x(0)} y={50} bold>בשירות: עד 6′</He>
      <Path d={`M${x(-15)} 60 V34`} className={red} /><Path d={`M${x(30)} 60 V34`} className={red} />
      <He x={x(-15)} y={26} className={redInk} bold>המתג מכבה</He>
      <He x={x(30)} y={26} className={redInk} bold>המתג מכבה</He>
      <He x={180} y={142} className={soft}>הסטייה מהזווית הנכונה, בדקות קשת</He>
      <He x={180} y={164}>הירוק הכהה: עד 2′, הסטייה המותרת בכיוון ראשוני</He>
    </Drawing>
  );
}

/** How the distance of the PAPI from the threshold is found. */
export function PapiSiting() {
  return (
    <Drawing title="המרחק נקבע לפי האות הנמוך ביותר בנתיב" width={W} height={200} label="מבט מהצד. ה-PAPI נמצא על הקרקע במרחק D מהסף. קרן בזווית M יוצאת ממנו כלפי מעלה ועוברת מעל הסף בגובה MEHT, גובה העין המינימלי. הגלגלים נמוכים מהעין, ומתחתיהם נשאר מרווח.">
      <Path d="M10 160 H350" width={3} />
      <rect x="296" y="148" width="18" height="12" rx="2" className={`${panel} ${line}`} strokeWidth="1.5" />
      <He x={305} y={182} bold>PAPI</He>
      <Path d="M296 152 L30 34" className={red} width={2} />
      <Path d="M296 150 L30 14" className={blue} dash="5 4" />
      <Path d="M110 158 V70" className={blue} /><Head x={110} y={70} to="up" className={blueInk} />
      <En x={104} y={114} anchor="end" className={blueInk} size={12}>MEHT</En>
      <He x={110} y={182} bold>הסף</He>
      <Path d="M116 170 H290" className={soft.replace("fill", "stroke")} /><En x={205} y={182} size={13}>D</En>
      <Path d="M252 160 Q250 146 256 135" width={1.5} /><En x={238} y={152} size={12}>M</En>
      <He x={345} y={22} anchor="start" className={blueInk}>מקווקו: הנתיב, 3°</He>
      <He x={345} y={40} anchor="start" className={redInk}>אדום: הקצה הנמוך של ״בנתיב״</He>
      <En x={345} y={64} anchor="end" size={13}>D = MEHT · cot M</En>
    </Drawing>
  );
}

/** Two rows of lights with the same number out: allowed, and not allowed. */
export function ServiceabilityRow() {
  const row = (y: number, title: string, out: number[], good: boolean) => (
    <g>
      <He x={350} y={y - 18} anchor="start" bold className={good ? undefined : redInk}>{title}</He>
      {Array.from({ length: 20 }, (_, i) => <Lamp key={i} x={18 + i * 17} y={y} r={6} color={out.includes(i) ? "off" : "white"} />)}
      {!good && <Path d={`M${18 + 9 * 17 - 12} ${y + 14} H${18 + 10 * 17 + 12}`} className={red} width={3} />}
    </g>
  );
  return (
    <Drawing title="שני גופים כבויים מתוך עשרים" width={W} height={132} label="שתי שורות של עשרים גופים, ובכל אחת שניים כבויים. למעלה הכבויים רחוקים זה מזה. למטה הם צמודים ונוצר רווח בקו." note="בשתי השורות 90% דולקים. ההבדל הוא רק במיקום.">
      {row(42, "רחוקים זה מזה: הקו עדיין נקרא", [4, 13], true)}
      {row(100, "צמודים: נוצר חור בקו", [9, 10], false)}
    </Drawing>
  );
}

/** The lighted X, and its two timings. */
export function LightedX() {
  // Five lamps from the centre to every tip, so the drawing is right however "arm" is read.
  const arm = Array.from({ length: 11 }, (_, i) => i - 5);
  const wave = (y: number, on: number, name: string) => {
    const s = 24;
    const steps = Array.from({ length: Math.ceil(8 / (2 * on)) }, (_, i) => i * 2 * on).filter((t) => t < 8);
    return (
      <g>
        <He x={350} y={y - 24} anchor="start" bold>{name}</He>
        <Path d={`M146 ${y} H${146 + 8 * s}`} width={1.5} />
        {steps.map((t) => <rect key={t} x={146 + t * s} y={y - 16} width={Math.min(on, 8 - t) * s} height="16" className="fill-amber-400" />)}
      </g>
    );
  };
  return (
    <Drawing title="X מואר: צורה וקצב" width={W} height={184} label="משמאל צורת X של אורות לבנים. מימין שני קצבים: לפי תקנה 90 שנייה דולק ושנייה כבוי, ולפי FAA שתיים וחצי שניות דולק ושתיים וחצי כבוי." note="תקנה 90(ג): לפחות חמישה אורות בכל זרוע. FAA: AC 150/5345-55A, סעיף 3.3. ציר הזמן: 8 שניות.">
      {arm.map((k) => [1, -1].map((s) => <Lamp key={`${k}${s}`} x={66 + k * 8.4} y={88 + s * k * 12.6} r={4.5} color="white" />))}
      {wave(76, 1, "תקנה 90: שנייה, שנייה")}
      {wave(142, 2.5, "FAA: 2.5 שניות, 2.5 שניות")}
    </Drawing>
  );
}

/** The same heliport by two books. */
export function HeliportPlan() {
  const pad = (cx: number, name: string, fato: LightColor, note: string) => {
    const side = (half: number, n: number) => Array.from({ length: n - 1 }, (_, i) => -half + (i * 2 * half) / (n - 1)).flatMap((t) => [[t, -half], [half, t], [-t, half], [-half, -t]] as const);
    return (
      <g>
        <He x={cx} y={18} bold size={12}>{name}</He>
        <rect x={cx - 66} y="34" width="132" height="132" className={`fill-none ${line}`} strokeDasharray="5 4" />
        <rect x={cx - 34} y="66" width="68" height="68" className={pavement} />
        <text x={cx} y="110" textAnchor="middle" fontSize="28" fontWeight="700" className="fill-white">H</text>
        {side(66, 4).map(([x, y], i) => <Lamp key={i} x={cx + x} y={100 + y} r={5} color={fato} />)}
        {side(34, 4).map(([x, y], i) => <Lamp key={i} x={cx + x} y={100 + y} r={4.5} color="green" />)}
        <He x={cx} y={188} className={soft}>{note}</He>
      </g>
    );
  };
  return (
    <Drawing title="אותו מנחת, שני ספרים" width={W} height={214} label="שני מנחתים. בשניהם אזור הנגיעה מוקף אורות ירוקים. לפי ICAO אזור הגישה הסופית מסומן באורות לבנים, ולפי FAA בירוקים." note="ICAO: נספח 14 כרך ב', מהדורה 5, 5.3.7 ו־5.3.9. FAA: AC 150/5390-2D, 4.13.">
      {pad(268, "ICAO", "white", "אזור גישה: לבן")}
      {pad(92, "FAA", "green", "אזור גישה: ירוק")}
    </Drawing>
  );
}

/** The main beam of a runway edge light: average inside, minimum at its border. */
export function IsoCandela() {
  return (
    <Drawing title="מה מודדים באלומה" width={W} height={222} label="שתי אליפסות זו בתוך זו. בתוך האליפסה הפנימית, האלומה הראשית, הממוצע הנדרש הוא 10,000 קנדלה, ובשום נקודה לא פחות מ-5,000. מחוץ לה העוצמה יורדת." note="הערכים: אור שפה של מסלול ברוחב 45 m, לבן. נספח 14 כרך א', תוספת 2, איור A2-9. הצורה מופשטת.">
      <line x1="30" x2="330" y1="104" y2="104" className={grid} /><line x1="180" x2="180" y1="14" y2="190" className={grid} />
      <ellipse cx="196" cy="100" rx="130" ry="74" className={`fill-amber-100 dark:fill-amber-950 ${line}`} strokeDasharray="5 4" />
      <ellipse cx="196" cy="100" rx="82" ry="42" className={`fill-amber-300 dark:fill-amber-700 ${line}`} strokeWidth="2" />
      <He x={196} y={92} bold className="fill-slate-900 dark:fill-white">האלומה הראשית</He>
      <En x={196} y={112} className="fill-slate-900 dark:fill-white">10,000 cd</En>
      <He x={196} y={128} className="fill-slate-900 dark:fill-white">בממוצע</He>
      <He x={196} y={158}>בכל נקודה: לפחות 5,000 cd</He>
      <Path d="M180 196 H194" className={red} width={3} />
      <He x={210} y={212} className={redInk}>הטיה פנימה, אל הציר: 3.5°</He>
    </Drawing>
  );
}

/** Visibility thresholds of the three frameworks on one scale. */
export function VisibilityScale() {
  const x = (m: number) => 20 + (m / 700) * 320;
  const marks: { m: number; y: number; text: string; cls: string }[] = [
    { m: 550, y: 34, text: "קטגוריה II מתחילה מתחת ל־550", cls: blue },
    { m: 366, y: 74, text: "FAA: 1,200 ft", cls: red },
    { m: 350, y: 98, text: "ICAO: 350", cls: line },
    { m: 300, y: 122, text: "ישראל: 300", cls: green },
  ];
  return (
    <Drawing title="שלושה ספים קרובים, ולא זהים" width={W} height={206} label="סרגל ראות מסלול במטרים. הסף הישראלי 300, של ICAO 350, ושל FAA 1,200 רגל שהם 366 מטר. ב-550 מטר נגמרת קטגוריה 1.">
      <Path d="M20 160 H340" width={3} />
      {[0, 100, 200, 300, 400, 500, 600, 700].map((m) => (
        <g key={m}><Path d={`M${x(m)} 156 V166`} width={1.5} /><En x={x(m)} y={182} size={10} className={soft}>{m}</En></g>
      ))}
      {marks.map((k) => (
        <g key={k.m}>
          <Path d={`M${x(k.m)} ${k.y} V160`} className={k.cls} />
          <He x={k.m === 550 ? x(k.m) - 8 : x(k.m) + (k.m === 366 ? 8 : k.m === 350 ? 16 : 38)} y={k.y + 4} anchor={k.m === 550 ? "start" : "end"} bold>{k.text}</He>
        </g>
      ))}
      <He x={180} y={200} className={soft}>ראות מסלול (RVR), מטרים</He>
    </Drawing>
  );
}

/** One question asked of three frameworks. */
export function Frameworks() {
  const rows: [string, string][] = [["תקנות הטיס 2026", "הדין לשדה אזרחי ברישיון"], ["נספח 14 של ICAO", "התקנות מפנות לטבלאות שלו"], ["חוזרי FAA, מסמכי EASA", "חומר מקצועי, לא הדין"]];
  return (
    <Drawing title="סדר הקריאה" width={W} height={212} label="שלוש קומות: תקנות הטיס 2026, שהן הדין. מתחתן נספח 14, שהתקנות מפנות אליו. ומתחתיו חוזרי FAA ומסמכי EASA, שהם חומר מקצועי.">
      {rows.map(([a, b], i) => (
        <g key={a}>
          <Box x={30 + i * 14} y={10 + i * 68} w={300 - i * 28} h={46}><He x={180} y={30 + i * 68} bold size={13}>{a}</He><He x={180} y={47 + i * 68} className={soft}>{b}</He></Box>
          {i < 2 && <><Path d={`M180 ${56 + i * 68} V${68 + i * 68}`} /><Head x={180} y={76 + i * 68} to="down" /></>}
        </g>
      ))}
    </Drawing>
  );
}
