import type { ReactNode } from "react";
import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the fault-finding and report lessons. Numbers are the example data of the companion building. */

const water = "fill-sky-300 dark:fill-sky-700";
const slab = "fill-slate-300 dark:fill-slate-600";

/** Symptom, hypotheses, a test that can refute, and back. */
export function FaultLoop() {
  const step = (x: number, y: number, title: string, sub: string) => (
    <Box x={x} y={y} w={150} h={50}>
      <He x={x + 75} y={y + 20} bold>{title}</He>
      <He x={x + 75} y={y + 38} className={soft}>{sub}</He>
    </Box>
  );
  return (
    <Drawing title="הלולאה של איתור תקלה" width={W} height={262} label="תסמין מוביל לרשימת השערות. מהרשימה בוחרים בדיקה שיכולה להפריך השערה. אם ההשערה הופרכה, מוחקים אותה וחוזרים לרשימה. אם נשארה השערה אחת, מתקנים ובודקים שהתסמין נעלם באותם תנאים. אם לא נעלם, חוזרים לרשימה.">
      {step(200, 10, "תסמין", "מה, איפה, ממתי")}
      {step(200, 100, "השערות", "כל מה שמסביר אותו")}
      {step(10, 100, "בדיקה מפריכה", "תוצאה צפויה מראש")}
      {step(10, 202, "נשארה אחת: תיקון", "רק עכשיו מחליפים")}
      {step(200, 202, "אימות", "באותם תנאים")}
      <Path d="M275 60 V92" /><Head x={275} y={100} to="down" />
      <Path d="M200 114 H168" /><Head x={160} y={114} to="left" />
      <Path d="M160 138 H192" className={red} dash="5 3" /><Head x={200} y={138} to="right" className={redInk} />
      <Path d="M85 150 V194" className={green} /><Head x={85} y={202} to="down" className={greenInk} />
      <Path d="M160 227 H192" className={green} /><Head x={200} y={227} to="right" className={greenInk} />
      <Path d="M275 202 V158" className={red} dash="5 3" /><Head x={275} y={150} to="up" className={redInk} />
      <He x={180} y={165} className={redInk}>הופרכה</He>
      <He x={268} y={180} anchor="start" className={redInk}>התסמין נשאר</He>
    </Drawing>
  );
}

/** One thermal picture, two causes. */
export function ThermalTwins() {
  const half = (x: number, title: string, wet: boolean) => (
    <g>
      <He x={x + 75} y={16} bold>{title}</He>
      <rect x={x} y={26} width="150" height="12" className={slab} />
      {wet ? (
        <>
          <Path d={`M${x + 8} 60 H${x + 142}`} className={blue} width={4} />
          {[0, 1, 2].map((i) => <circle key={i} cx={x + 75} cy={72 + i * 9} r="3" className={water} />)}
          <rect x={x + 45} y={100} width="60" height="9" className={water} />
        </>
      ) : (
        <rect x={x + 40} y={56} width="70" height="34" className={`${panel} ${blue}`} strokeWidth="2" />
      )}
      {!wet && <He x={x + 75} y={77} className={blueInk}>אוויר קר</He>}
      <Path d={`M${x} 110 H${x + 150}`} width={3} />
      <Path d={`M${x + 75} 176 L${x + 30} 114 M${x + 75} 176 L${x + 120} 114`} className={grid} width={1.5} />
      <rect x={x + 58} y={176} width="34" height="18" rx="3" className={`${panel} ${line}`} strokeWidth="1.5" />
      <ellipse cx={x + 75} cy={124} rx="34" ry="8" className="fill-indigo-400 dark:fill-indigo-600" />
      <En x={x + 75} y={150} size={12}>18 °C</En>
      <He x={x + 75} y={212} className={wet ? redInk : greenInk} bold>{wet ? "מד לחות: רטוב" : "מד לחות: יבש"}</He>
    </g>
  );
  return (
    <Drawing title="אותה תמונה תרמית, שתי סיבות" width={W} height={222} label="שתי תקרות זו ליד זו, ובשתיהן המצלמה התרמית מראה כתם קר של 18 מעלות. בראשונה תעלה עם אוויר קר נוגעת בלוח והתקרה יבשה. בשנייה מים מטפטפים מצינור והלוח רטוב. רק מד הלחות מבדיל ביניהן." note="ערכי הדוגמה. המצלמה מודדת טמפרטורה של פני השטח ולא מים.">
      {half(15, "מים על הלוח", true)}
      <Path d="M180 24 V204" className={grid} />
      {half(195, "תעלה צמודה ללוח", false)}
    </Drawing>
  );
}

/** Where the clamp closes decides what it reads. */
export function ClampPlacement() {
  const names = ["L1", "L2", "L3", "N"];
  const cable = (y: number, title: string, all: boolean, reading: string, means: string) => (
    <g>
      <He x={350} y={y} anchor="start" bold>{title}</He>
      {names.map((n, i) => (
        <g key={n}>
          <En x={18} y={y + 22 + i * 15} size={10} className={soft}>{n}</En>
          <Path d={`M30 ${y + 18 + i * 15} H215`} className={i === 3 ? blue : line} width={3} />
        </g>
      ))}
      <ellipse cx="120" cy={y + (all ? 40 : 33)} rx="13" ry={all ? 34 : 9} className={`fill-none ${red}`} strokeWidth="4" />
      <Box x={235} y={y + 14} w={112} h={48}>
        <En x={291} y={y + 34} size={14}>{reading}</En>
        <He x={291} y={y + 52} className={soft}>{means}</He>
      </Box>
    </g>
  );
  return (
    <Drawing title="אותה צבת, אותו כבל" width={W} height={206} label="למעלה הצבת סוגרת רק על מוליך L2 ומראה 31 אמפר, העומס של המופע. למטה הצבת סוגרת על כל ארבעת המוליכים ומראה 0.02 אמפר, כי הזרמים מבטלים זה את זה. מה שנשאר הוא זליגה.">
      {cable(18, "סביב מוליך אחד", false, "31 A", "עומס המופע")}
      <Path d="M15 104 H345" className={grid} />
      {cable(122, "סביב כל המוליכים", true, "0.02 A", "זליגה, לא עומס")}
    </Drawing>
  );
}

/** Section of the floor 4 ceiling void with the places water can come from. */
export function StainPaths() {
  return (
    <Drawing title="חתך מעל הכתם בקומה 4" width={W} height={300} label="חתך בחלל התקרה של קומה 4. למעלה רצפת קומה 5 ועליה מטבחון. בחלל התקרה: צינור ביוב מהמטבחון, צינור מי שתייה, צינור מים מקוררים מבודד, מפוח נחשון וצינור ניקוז עיבוי שיוצא ממנו אל הפיר, ומשמאל קיר החזית. על התקרה האקוסטית כתם. מסומנים חמישה מקורות אפשריים." note="1 ביוב המטבחון · 2 מי שתייה · 3 מים מקוררים: הזעה או דליפה · 4 ניקוז עיבוי · 5 חדירה מהחזית. סכמה, לא בקנה מידה.">
      <He x={346} y={14} anchor="start" className={soft}>קומה 5</He>
      <rect x="24" y="52" width="326" height="16" className={slab} />
      <rect x="10" y="4" width="14" height="236" className={slab} />
      <Path d="M150 52 V30 H214 V52" /><Path d="M170 30 q12 14 24 0" /><He x={182} y={22}>מטבחון</He>
      <Path d="M182 37 V94 L350 104" width={5} /><Pin x={236} y={97} n={1} />
      <Path d="M206 40 V78 H350" className={green} width={3} /><Pin x={300} y={78} n={2} />
      <Path d="M350 126 H111 V142" className={blue} width={7} /><Pin x={170} y={126} n={3} />
      <rect x="78" y="142" width="66" height="32" rx="4" className={`${panel} ${line}`} strokeWidth="1.5" /><En x={111} y={162}>FCU</En>
      <Path d="M144 164 L350 184" className={red} width={4} /><Pin x={275} y={177} n={4} />
      <Path d="M24 228 H350" dash="26 4" width={3} />
      <ellipse cx="226" cy="230" rx="38" ry="5" className="fill-amber-600 dark:fill-amber-500" />
      <He x={226} y={252} bold>הכתם</He>
      <Path d="M0 60 l10 10 M0 80 l10 10 M0 100 l10 10" className={blue} width={1.5} /><Pin x={17} y={130} n={5} />
      <He x={346} y={274} anchor="start" className={soft}>קומה 4, תקרה אקוסטית</He>
      <He x={346} y={290} anchor="start" className={soft}>הפיר בצד ימין, החזית בצד שמאל</He>
    </Drawing>
  );
}

/** Current of phase L2 in DB-03 through the night. */
export function NightCurrent() {
  const x = (h: number) => 40 + ((h - 18) / 14) * 306;
  const y = (a: number) => 190 - a * 2.4;
  return (
    <Drawing title="לילה אחד במופע L2" width={W} height={232} label="גרף של הזרם במופע L2 בלוח DB-03 משעה 18:00 עד 08:00. בערב 36 אמפר, משעה 21:00 31 אמפר. בשעה 02:00 הזרם קופץ ל-52.7 אמפר. בשעה 02:38 המפסק קופץ והזרם יורד לאפס עד 07:10. קו מסומן ב-40 אמפר, הזרם הנקוב של המפסק." note="נתוני הדוגמה, רישום של אוגר נתונים שהתקין חשמלאי בעל רישיון מתאים.">
      {[0, 20, 40, 60].map((a) => <g key={a}><Path d={`M40 ${y(a)} H346`} className={a === 40 ? red : grid} width={a === 40 ? 2 : 1} dash={a === 40 ? "6 4" : undefined} /><En x={34} y={y(a) + 4} anchor="end" className={soft}>{a}</En></g>)}
      <Path d={`M${x(18)} ${y(36)} H${x(21)} V${y(31)} H${x(26)} V${y(52.7)} H${x(26.63)} V${y(0)} H${x(31.17)} V${y(33)} H${x(32)}`} className={blue} width={2.5} />
      {[[18, "18:00"], [22, "22:00"], [26, "02:00"], [30, "06:00"]].map(([h, t]) => <En key={t} x={x(h as number)} y={208} className={soft}>{t}</En>)}
      <En x={x(26.8)} y={y(52.7) + 4} anchor="start" className={blueInk}>52.7 A</En>
      <En x={x(23.5)} y={y(31) + 16} className={blueInk}>31 A</En>
      <He x={x(18.2)} y={y(40) - 7} anchor="end" className={redInk}>הזרם הנקוב של המפסק</He>
      <He x={x(26.9)} y={y(22)} anchor="end">המפסק קפץ</He><En x={x(26.9)} y={y(22) + 16} anchor="start">02:38</En>
      <He x={196} y={226} className={soft}>שעה</He><En x={34} y={y(60) - 12} anchor="end" className={soft}>A</En>
    </Drawing>
  );
}

/** Chilled-water readings of floors 5 and 6 side by side. */
export function FloorSixReadings() {
  const floor = (y: number, n: number, t1: string, t2: string, q: string, p: string, low: boolean) => (
    <g>
      <Path d={`M318 ${y + 18} H150`} className={blue} width={4} />
      <Path d={`M296 ${y + 52} H150`} className={red} width={4} />
      <Box x={70} y={y + 6} w={80} h={58}><He x={110} y={y + 32} bold>קומה {n}</He><En x={110} y={y + 50} className={low ? redInk : greenInk}>{p}</En></Box>
      <En x={226} y={y + 12}>{t1}</En><En x={226} y={y + 68}>{t2}</En>
      <En x={226} y={y + 40} className={low ? redInk : greenInk} size={12}>{q}</En>
    </g>
  );
  return (
    <Drawing title="אותו קו עולה, שתי קומות" width={W} height={226} label="קו אספקה וקו חזרה של מים מקוררים מזינים את קומה 5 ואת קומה 6. קומה 6: אספקה 7.2 מעלות, חזרה 13.4, ספיקה 1.9 ליטר לשנייה, 49.4 קילוואט. קומה 5: אספקה 7.1, חזרה 12.2, ספיקה 3.7 ליטר לשנייה, 79.1 קילוואט." note="נתוני הדוגמה. התכנון: 80 kW, 7/12 °C, 3.82 L/s לקומה.">
      <Path d="M318 206 V28" className={blue} width={5} /><Path d="M296 206 V62" className={red} width={5} />
      {floor(10, 6, "7.2 °C", "13.4 °C", "1.9 L/s", "49.4 kW", true)}
      <Path d="M15 92 H280" className={grid} />
      {floor(104, 5, "7.1 °C", "12.2 °C", "3.7 L/s", "79.1 kW", false)}
      <He x={344} y={220} anchor="start" className={blueInk}>אספקה</He><He x={300} y={220} anchor="start" className={redInk}>חזרה</He>
    </Drawing>
  );
}

/** The chain an expert opinion has to keep unbroken. */
export function OpinionStructure() {
  const row = (y: number, title: string, sub: string, c?: ReactNode) => (
    <g>
      <Box x={60} y={y} w={240} h={36}><He x={290} y={y + 16} anchor="start" bold>{title}</He><He x={290} y={y + 30} anchor="start" size={10} className={soft}>{sub}</He></Box>
      {c}
    </g>
  );
  const parts = [
    ["מי כותב", "השכלה וניסיון בתחום השאלה"],
    ["מה נשאל", "שאלה אחת ברורה, ומי שאל"],
    ["על מה נשענים", "מסמכים, ביקור, מה לא קיבלנו"],
    ["ממצאים", "מה נמדד ונראה, בלי פרשנות"],
    ["נימוק", "איך הממצאים מובילים לתשובה"],
    ["מסקנה", "תשובה לשאלה, ודרגת הביטחון"],
    ["מגבלות", "מה לא נבדק, ומה ישנה את הדעה"],
  ] as const;
  return (
    <Drawing title="השלד של חוות דעת" width={W} height={352} label="שבעה חלקים מלמעלה למטה: מי כותב, מה נשאל, על מה נשענים, ממצאים, נימוק, מסקנה ומגבלות. חץ מימין מחבר את המסקנה חזרה אל השאלה. חץ משמאל מחבר כל נימוק לממצא.">
      {parts.map(([t, s], i) => <g key={t}>{row(6 + i * 44, t, s)}</g>)}
      <Path d="M300 244 H326 V68 H308" className={blue} /><Head x={300} y={68} to="left" className={blueInk} />
      <Path d="M60 200 H36 V156 H52" className={green} /><Head x={60} y={156} to="right" className={greenInk} />
      <He x={300} y={326} anchor="start" className={blueInk}>קו כחול: המסקנה עונה בדיוק על השאלה</He>
      <He x={300} y={343} anchor="start" className={greenInk}>קו ירוק: כל נימוק נשען על ממצא</He>
    </Drawing>
  );
}
