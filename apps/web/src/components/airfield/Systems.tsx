import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, Earth, green, greenInk, grid, Head, Lamp, line, panel, Path, pavement, red, redInk, soft, W } from "./base";

/** Drawings of what is behind the lights: supply, standby, cables, earthing and control. */

/** The light during a mains failure, with a standby diesel and with a one-second source. */
export function SwitchOver() {
  const x = (t: number) => 44 + ((t + 2) / 20) * 300;
  const y = (p: number) => 150 - p * 1.1;
  return (
    <Drawing title="הזמן נמדד על האור" width={W} height={236} label="גרף של עוצמת האור באחוזים מול הזמן בשניות. ברגע 0 הרשת נופלת והאור יורד מתחת ל-50 אחוז. קו אחד חוזר מעל 50 אחוז תוך פחות משנייה, מקור ללא הפסקה כמעט. קו שני, של גנרטור עומד, חוזר אחרי כ-11 שניות: ההתנעה הסתיימה ב-8, והעברת העומס והווסתים הוסיפו 3." note="הזמנים של הגנרטור הם דוגמה להמחשה. ההגדרה: נספח 14 כרך א', 1.1, ״זמן מעבר״.">
      {[0, 50, 100].map((p) => <g key={p}><line x1="44" x2="348" y1={y(p)} y2={y(p)} className={p === 50 ? red : grid} strokeDasharray={p === 50 ? "5 4" : undefined} /><En x={40} y={y(p) + 4} anchor="end" className={soft}>{p}%</En></g>)}
      <Path d={`M${x(-2)} ${y(100)} H${x(0)} L${x(0.1)} ${y(0)} H${x(10.6)} L${x(11.2)} ${y(100)} H${x(18)}`} className={blue} width={2.5} />
      <Path d={`M${x(0)} ${y(97)} L${x(0.25)} ${y(20)} L${x(0.7)} ${y(97)} H${x(10.4)}`} className={green} width={2.5} />
      <Path d={`M${x(8)} ${y(0)} V${y(0) - 18}`} dash="3 3" /><He x={x(8)} y={y(0) - 24}>הגנרטור מוכן</He>
      {[0, 5, 10, 15].map((t) => <En key={t} x={x(t)} y={168} className={soft}>{t}</En>)}
      <Path d={`M${x(15)} 28 V150`} className={red} dash="5 4" /><En x={x(15)} y={20} className={redInk}>15 s</En>
      <He x={x(5.2)} y={y(100) - 8} bold className={greenInk}>מקור של שנייה</He>
      <He x={x(4.6)} y={y(0) - 10} bold className={blueInk}>גנרטור עומד</He>
      <He x={196} y={188} className={soft}>שניות מרגע נפילת הרשת</He>
      <He x={196} y={212}>מה שנספר: מתחת ל־50% ועד החזרה מעל 50%</He>
    </Drawing>
  );
}

/** Three ways to feed lights that may be dark for one second only. */
export function BackupOptions() {
  const row = (y: number, title: string, items: string[], ok: string) => (
    <g>
      <He x={350} y={y} anchor="start" bold>{title}</He>
      {items.map((t, i) => (
        <g key={t}>
          <Box x={262 - i * 84} y={y + 10} w={76} h={32}><He x={300 - i * 84} y={y + 30}>{t}</He></Box>
          {i < items.length - 1 && <Path d={`M${262 - i * 84} ${y + 26} H${254 - i * 84}`} className={blue} width={3} />}
        </g>
      ))}
      <He x={350} y={y + 58} anchor="start" className={soft}>{ok}</He>
    </g>
  );
  return (
    <Drawing title="שלוש דרכים להזין אור" width={W} height={256} label="דרך ראשונה: רשת, מפסק העברה וגנרטור עומד, מתאימה ל-15 שניות. דרך שנייה: רשת, אל-פסק ווסתים, עם גנרטור מאחור, מתאימה לשנייה. דרך שלישית: הגנרטור פועל כמקור ראשי והרשת ממתינה, מתאימה לשנייה.">
      {row(16, "גנרטור עומד", ["רשת", "מפסק העברה", "וסתים"], "אחרי ההתנעה חוזר האור. מתאים ל־15 שניות, לא לשנייה")}
      <line x1="15" x2="345" y1="86" y2="86" className={grid} />
      {row(102, "אל־פסק, וגנרטור מאחוריו", ["רשת או גנרטור", "אל־פסק", "וסתים"], "האל־פסק מגשר עד שהגנרטור מייצב. מתאים לשנייה")}
      <line x1="15" x2="345" y1="172" y2="172" className={grid} />
      {row(188, "הגנרטור עובד, הרשת ממתינה", ["גנרטור פועל", "מפסק העברה", "וסתים"], "רק מעבירים, לא מתניעים. מתאים לשנייה")}
    </Drawing>
  );
}

/** Section of a trench for a high-voltage cable by the Israeli regulations. */
export function CableTrench() {
  const s = 1.55;
  const top = 34;
  return (
    <Drawing title="עומק כבל מתח גבוה" width={W} height={236} label="חתך בתעלה. פני הקרקע למעלה. סרט אזהרה בעומק חצי מטר לפחות, מתחתיו הגנה מכנית וחול, והכבל בעומק 90 סנטימטר. לשם השוואה מסומן קו ב-45 סנטימטר, המינימום של FAA ו-ICAO." note="תקנות החשמל (התקנת כבלים במתח גבוה), תקנות 24 עד 28: 70 cm מתחת למרצפות, 90 cm בלי כיסוי, 100 cm מתחת לכביש.">
      <rect x="10" y={top} width="340" height="180" className="fill-amber-100 dark:fill-amber-950" />
      <Path d={`M10 ${top} H350`} width={3} />
      <rect x="110" y={top} width="130" height={105 * s} className={`fill-amber-50 dark:fill-stone-800 ${line}`} strokeDasharray="4 3" />
      <rect x="110" y={top + 78 * s} width="130" height={27 * s} className="fill-yellow-200 dark:fill-yellow-900" />
      <Path d={`M116 ${top + 52 * s} H234`} className={red} width={4} />
      <rect x="122" y={top + 72 * s} width="106" height="8" className="fill-stone-500" />
      {[150, 200].map((x) => <circle key={x} cx={x} cy={top + 90 * s} r="8" className="fill-slate-900 stroke-slate-400" strokeWidth="2" />)}
      <Path d={`M66 ${top + 2} V${top + 90 * s}`} /><Path d={`M58 ${top + 90 * s} H100`} width={1.5} /><En x={60} y={top + 54 * s} anchor="end" size={12}>90 cm</En>
      <Path d={`M14 ${top + 45 * s} H346`} dash="5 4" className={blue} width={1.5} />
      <En x={346} y={top + 45 * s - 6} anchor="end" className={blueInk}>45 cm: FAA, ICAO</En>
      <He x={346} y={top + 52 * s + 14} anchor="start" className={redInk}>סרט אזהרה</He>
      <He x={346} y={top + 76 * s + 4} anchor="start">הגנה מכנית</He>
      <He x={346} y={top + 92 * s + 6} anchor="start">הכבלים, בחול</He>
      <He x={346} y={22} anchor="start" className={soft}>פני הקרקע, בלי כיסוי</He>
    </Drawing>
  );
}

/** The two counterpoise methods of the FAA circular. */
export function Counterpoise() {
  const lights = [50, 137, 224, 311];
  const scene = (y: number, title: string, bonded: boolean) => (
    <g>
      <He x={350} y={y} anchor="start" bold>{title}</He>
      <rect x="10" y={y + 8} width="340" height="22" className={pavement} />
      <He x={180} y={y + 23}>המיסעה</He>
      <Path d={bonded ? `M10 ${y + 66} H350` : `M10 ${y + 48} H350`} className={green} width={3} />
      {lights.map((x) => <g key={x}><circle cx={x} cy={y + 66} r="9" className={`${panel} ${bonded ? green : line}`} strokeWidth={bonded ? 3 : 1.5} /><Lamp x={x} y={y + 66} r={4.5} color="white" /></g>)}
      <He x={350} y={y + 92} anchor="start" className={soft}>{bonded ? "המוליך מחובר לכל תא תאורה" : "המוליך באמצע, בין המיסעה לגופים, ולא מחובר אליהם"}</He>
    </g>
  );
  return (
    <Drawing title="שתי שיטות, מבט מלמעלה" width={W} height={234} label="שיטה ראשונה: מוליך ההגנה מברקים עובר דרך תאי התאורה ומחובר לכולם. שיטה שנייה: המוליך עובר במקביל לשפת המיסעה, באמצע הדרך אל הגופים, ולא מחובר אליהם." note="FAA AC 150/5340-30J, סעיף 12.5. שיטת הבידוד מותרת שם רק לאורות שפה בשטח לא סלול.">
      {scene(16, "השוואת פוטנציאלים", true)}
      <line x1="15" x2="345" y1="118" y2="118" className={grid} />
      {scene(136, "בידוד", false)}
    </Drawing>
  );
}

/** An airfield's high-voltage ring, with one section out. */
export function AirfieldRing({ fault = false }: { fault?: boolean }) {
  const st = [
    { x: 250, y: 60, t: "טרמינל" },
    { x: 250, y: 160, t: "מרכז תאורה ב" },
    { x: 100, y: 160, t: "מגדל" },
    { x: 100, y: 60, t: "מרכז תאורה א" },
  ];
  return (
    <Drawing title={fault ? "קטע אחד נפגע" : "טבעת מתח גבוה של שדה"} width={W} height={222} label={fault ? "אותה טבעת. הקטע בין הטרמינל למרכז תאורה ב נפגע ובודד משני צדיו. נקודת הפתיחה נסגרה, וכל התחנות ממשיכות לקבל הזנה מהצד השני." : "טבעת שמחברת תחנה ראשית, טרמינל, מרכז תאורה ב, מגדל ומרכז תאורה א, עם שתי הזנות אל התחנה הראשית. הטבעת פתוחה בנקודה אחת."}>
      <Path d="M175 24 H250 V160 H100 V24 H175" className={blue} width={3} />
      <Box x={125} y={8} w={100} h={32}><He x={175} y={28} bold>תחנה ראשית</He></Box>
      {st.map((s) => <Box key={s.t} x={s.x - 44} y={s.y - 15} w={88} h={30}><He x={s.x} y={s.y + 4}>{s.t}</He></Box>)}
      {fault ? (
        <>
          <Path d="M242 100 l16 20 M258 100 l-16 20" className={red} width={4} />
          <He x={350} y={114} anchor="start" className={redInk} bold>תקלה מבודדת</He>
          <He x={175} y={186} className={greenInk} bold>הנקודה נסגרה</He>
        </>
      ) : (
        <>
          <rect x="168" y="152" width="14" height="16" className="fill-white dark:fill-slate-900" />
          <Path d="M166 160 L180 148" width={2.5} />
          <He x={175} y={190} bold>נקודה פתוחה</He>
        </>
      )}
      <He x={175} y={212} className={soft}>{fault ? "כל התחנות מוזנות, בלי רזרבה עד התיקון" : "בשגרה כל תחנה מוזנת מצד אחד"}</He>
    </Drawing>
  );
}

/** Mounting height of apron floodlights against the pilot's eye. */
export function ApronGlare() {
  return (
    <Drawing title="גובה הפנס מול העין של הטייס" width={W} height={214} label="עמוד תאורה בגובה 12 מטר ולידו מטוס שבו עין הטייס בגובה 6 מטר. הפנס מכוון כלפי מטה, והאור לא יוצא מעל האופק." note="נקודת מוצא: ICAO Doc 9157 חלק 4, פרק 13. הגובה 6 m הוא דוגמה.">
      <Path d="M10 180 H350" width={3} />
      <Path d="M60 180 V36" width={4} /><rect x="58" y="30" width="26" height="9" className="fill-amber-500" transform="rotate(20 60 34)" />
      <path d="M78 42 L118 178 L318 178 Z" className="fill-amber-300/40" />
      <Path d="M84 38 H340" dash="4 4" className={grid} /><He x={345} y={30} anchor="start" className={soft}>מעל הקו: אין אור ישיר</He>
      <path d="M210 126 q8 -20 34 -20 h96 v44 h-112 q-18 -6 -18 -24z" className={`${panel} ${line}`} strokeWidth="2" />
      <Path d="M250 150 V178 M322 150 V178" width={4} />
      <circle cx="234" cy="116" r="4" className="fill-rose-600" />
      <Path d="M196 116 V178" className={red} /><Path d="M190 116 H228" className={red} width={1} dash="3 3" /><En x={190} y={152} anchor="end" className={redInk} size={12}>6 m</En>
      <Path d="M34 36 V178" className={blue} /><En x={30} y={24} anchor="start" className={blueInk} size={12}>12 m</En>
      <He x={180} y={202} bold>לפחות פי שניים מגובה העין</He>
    </Drawing>
  );
}

/** What stays lit when the link between the tower and the vault is lost. */
export function ControlLoss() {
  const col = (cx: number, title: string, before: string, after: string) => (
    <g>
      <He x={cx} y={18} bold size={12}>{title}</He>
      <Box x={cx - 70} y={30} w={140} h={36}><He x={cx} y={52}>לפני: {before}</He></Box>
      <Path d={`M${cx} 66 V92`} className={red} dash="4 3" /><Head x={cx} y={100} to="down" className={redInk} />
      <Box x={cx - 70} y={102} w={140} h={36}><He x={cx} y={124} bold>אחרי: {after}</He></Box>
    </g>
  );
  return (
    <Drawing title="הקשר עם המגדל נותק" width={W} height={186} label="שתי התנהגויות. סוג A עובר למצב שנקבע מראש. סוג B נשאר במצב האחרון. בשתיהן האורות לא כבים." note="FAA AC 150/5345-56B, סעיף 7. לקטגוריה II ו־III נדרש שם סוג B.">
      {col(268, "סוג A", "דרגה 5", "מצב שנקבע מראש")}
      {col(92, "סוג B", "דרגה 5", "דרגה 5")}
      <He x={180} y={166} className={soft}>בשני הסוגים: האורות לא כבים</He>
    </Drawing>
  );
}

/** Stages of a runway project around a runway that stays open. */
export function Phases() {
  const rows = [
    { t: "תעלות וצינורות", from: 0, to: 4, night: true },
    { t: "תאים וכבלים", from: 3, to: 7, night: true },
    { t: "וסתים ובקרה", from: 5, to: 8, night: false },
    { t: "החלפת מעגל A", from: 8, to: 9, night: true },
    { t: "החלפת מעגל B", from: 9, to: 10, night: true },
    { t: "בדיקות וטיסה", from: 10, to: 12, night: false },
  ];
  return (
    <Drawing title="שלבים, כשהמסלול ממשיך לעבוד" width={W} height={226} label="לוח זמנים של 12 שבועות: תעלות וצינורות, תאים וכבלים, וסתים ובקרה, החלפת מעגל A, החלפת מעגל B, ובדיקות. העבודות שבתוך רצועת המסלול מתבצעות בסגירות לילה." note="דוגמה להמחשה. מעגל A מוחלף ונבדק לפני שנוגעים במעגל B.">
      {rows.map((r, i) => (
        <g key={r.t}>
          <He x={350} y={26 + i * 28} anchor="start">{r.t}</He>
          <line x1="10" x2="240" y1={34 + i * 28} y2={34 + i * 28} className={grid} />
          <rect x={10 + ((12 - r.to) / 12) * 230} y={14 + i * 28} width={((r.to - r.from) / 12) * 230} height="16" rx="3" className={r.night ? "fill-brand-700" : "fill-amber-500"} />
        </g>
      ))}
      <He x={236} y={200} anchor="start" className={soft}>התחלה</He><He x={14} y={200} anchor="end" className={soft}>שבוע 12</He>
      <rect x="330" y="208" width="10" height="10" className="fill-brand-700" /><He x={324} y={217} anchor="start">סגירת לילה</He>
      <rect x="220" y="208" width="10" height="10" className="fill-amber-500" /><He x={214} y={217} anchor="start">בלי סגירה</He>
    </Drawing>
  );
}

/** The bonding of a light base, for the acceptance test. */
export function InsulationSetup() {
  return (
    <Drawing title="מדידת בידוד של לולאה" width={W} height={184} label="הלולאה מנותקת מהווסת. הקצוות מחוברים יחד אל ההדק החי של בודק הבידוד, וההדק השני מחובר לאדמה. הזרם הזעיר זולג דרך הבידוד לאורך כל המעגל.">
      <Box x={10} y={58} w={74} h={48}><He x={47} y={78} bold>בודק בידוד</He><En x={47} y={96}>1000 V</En></Box>
      <Path d="M84 72 H120 M120 72 V40 H340 V104 H120 V72" className={red} width={2.5} />
      <Path d="M47 106 V128" className={green} /><Earth x={47} y={126} />
      {[160, 220, 280].map((x) => <g key={x}><Path d={`M${x} 106 V126`} className={blue} width={1.5} dash="2 3" /><Earth x={x} y={128} className={line} /><Lamp x={x} y={40} r={6} color="off" /></g>)}
      <circle cx="120" cy="72" r="4" className="fill-rose-700" />
      <He x={234} y={76}>הלולאה, שני הקצוות יחד</He>
      <He x={220} y={172} className={blueInk} bold>זליגה דרך הבידוד, במקביל לאורך הדרך</He>
    </Drawing>
  );
}
