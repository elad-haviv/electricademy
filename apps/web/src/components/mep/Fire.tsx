import type { ReactNode } from "react";
import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the fire and integration modules of the MEP supervision track. */

/** A box with one or two centred Hebrew lines. */
const Tag = ({ x, y, w, h = 30, lines, bold }: { x: number; y: number; w: number; h?: number; lines: string[]; bold?: boolean }) => (
  <Box x={x} y={y} w={w} h={h}>
    {lines.map((t, i) => <He key={t} x={x + w / 2} y={y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 14} bold={bold}>{t}</He>)}
  </Box>
);

/** From a trigger, through the control unit, to equipment that other contractors installed. */
export function FireChain() {
  const inputs = ["גלאי", "לחצן", "מפסק זרימה", "כיבוי אחר"];
  const outputs = ["צופרים וכריזה", "מפוחי עשן ודחיסה", "הפסקת מיזוג", "דלתות אש ומבוקרות", "מעליות"];
  return (
    <Drawing title="מהאות ועד הפעולה" width={W} height={282} label="מימין ארבעה מקורות אות: גלאי, לחצן, מפסק זרימה וכיבוי אחר. כולם מגיעים לרכזת גילוי האש FACP שבאמצע. ממנה יוצאות פקודות לחמש קבוצות משמאל: צופרים וכריזה, מפוחי עשן ודחיסה, הפסקת מיזוג, דלתות אש ודלתות מבוקרות, ומעליות. קו מקווקו מסמן את הגבול בין קבלן הגילוי לקבלנים האחרים.">
      <He x={312} y={16} bold>אות</He>
      <He x={208} y={16} bold>רכזת</He>
      <He x={70} y={16} bold>פעולה</He>
      <Path d="M250 47 V197" />
      {inputs.map((t, i) => <g key={t}><Path d={`M268 ${47 + i * 50} H250`} /><Tag x={268} y={32 + i * 50} w={84} lines={[t]} /></g>)}
      <Path d="M250 122 H244" /><Head x={238} y={122} to="left" />
      <Tag x={178} y={92} w={60} h={60} lines={[""]} />
      <He x={208} y={116} bold>גילוי אש</He><En x={208} y={134}>FACP</En>
      <Path d="M178 122 H146 M146 43 V203" className={blue} />
      {outputs.map((t, i) => <g key={t}><Path d={`M146 ${43 + i * 40} H138`} className={blue} /><Head x={130} y={43 + i * 40} to="left" className={blueInk} /><Tag x={8} y={28 + i * 40} w={122} lines={[t]} /></g>)}
      <Path d="M162 26 V226" className={red} dash="5 4" />
      <He x={180} y={244} className={redInk} bold>הגבול בין החוזים: כאן נופלות הבעיות</He>
      <He x={180} y={264} className={soft}>האישור של כל מערכת לא בודק את הקו הכחול</He>
    </Drawing>
  );
}

/** A sprinkler as planned, and the same sprinkler after a beam was added to the ceiling. */
export function SprinklerBeam() {
  const scene = (x: number, title: string, beam: boolean) => (
    <g>
      <He x={x + 80} y={16} bold className={beam ? redInk : greenInk}>{title}</He>
      <rect x={x} y="28" width="160" height="12" className={`${panel} ${line}`} strokeWidth="1.5" />
      <Path d={`M${x + 80} 40 V54`} width={4} />
      <Path d={`M${x + 72} 58 H${x + 88}`} width={3} />
      <path d={beam ? `M${x + 80} 60 L${x + 12} 150 H${x + 100} V76 Z` : `M${x + 80} 60 L${x + 12} 150 H${x + 148} Z`} className="fill-sky-300/40" />
      {beam && <rect x={x + 100} y="40" width="18" height="42" className={`fill-amber-200 dark:fill-amber-900 ${red}`} strokeWidth="2" />}
      <Path d={`M${x} 150 H${x + 160}`} width={3} />
    </g>
  );
  return (
    <Drawing title="אותו מתז, לפני הקורה ואחריה" width={W} height={208} label="שני חתכים של חדר. מימין, לפי התוכנית: המים של המתז מגיעים לשני צדי החדר. משמאל, אחרי שנוספה קורה ליד המתז: הקורה חוסמת, וצד אחד של החדר נשאר יבש." note="המחשה בלבד, לא בקנה מידה. המרחקים המותרים כתובים בתקן ובתכנון.">
      {scene(190, "לפי התוכנית", false)}
      {scene(10, "בתקרה הגמורה", true)}
      <He x={270} y={136}>מים</He><He x={66} y={136}>מים</He>
      <He x={139} y={124} bold className={redInk}>יבש</He>
      <He x={152} y={62} className={redInk}>קורה</He>
      <He x={270} y={172} className={soft}>הפיזור מכסה את החדר</He>
      <He x={90} y={172} className={soft}>הצד שמאחורי הקורה חסום</He>
      <He x={180} y={198}>המתז לא זז. מה שסביבו השתנה</He>
    </Drawing>
  );
}

/** Section of the core: smoke leaves the floor lobby, clean air enters the stair, make-up air enters the lobby. */
export function StairSmokeSection() {
  return (
    <Drawing title="מאיפה נכנס אוויר ולאן יוצא עשן" width={W} height={348} label="חתך בבניין בקומת האירוע. משמאל חדר מדרגות מוגן: מפוח SPF-1 בגג דוחף אליו אוויר נקי, ובראשו מדפי עשן. באמצע הלובי הקומתי עם עשן. עשן יוצא מהלובי דרך מדף עשן לפיר, ומשם למפוח FSF-1 בגג. אוויר חלופי עולה בפיר נפרד ונכנס ללובי מהצד השני, נמוך." note="תרשים עקרוני. המיקומים והספיקות לפי התכנון.">
      <Path d="M20 80 H340" width={3} />
      <Path d="M30 80 V300 M130 80 V178 M130 236 V300" width={3} />
      <Path d="M130 178 V236" className={blue} width={4} dash="6 3" />
      <Path d="M250 80 V150 M250 180 V300 M290 80 V300" width={3} />
      <Path d="M250 150 V180" className={red} width={4} dash="4 3" />
      <Path d="M130 130 H250 M130 240 H140 M166 240 H250" width={3} />
      <Path d="M140 240 V300 M166 240 V300" className={green} width={1.5} />
      <Path d="M36 292 h14 v-16 h14 v-16 h14 v-16 h14 v-16 h14 v-16 h14" width={1.5} className={line} />
      <rect x="132" y="132" width="116" height="40" className="fill-slate-400/40" />
      <Box x={54} y={34} w={52} h={28}><En x={80} y={52}>SPF-1</En></Box>
      <Path d="M80 62 V110" className={blue} width={3} /><Head x={80} y={118} to="down" className={blueInk} />
      <He x={80} y={136} className={blueInk} bold>אוויר נקי</He>
      <Path d="M108 80 H126" className={red} width={5} /><Pin x={117} y={64} n={1} />
      <Path d="M92 192 H112" className={blue} /><Head x={120} y={192} to="right" className={blueInk} />
      <Pin x={146} y={205} n={2} />
      <Box x={244} y={34} w={52} h={28}><En x={270} y={52}>FSF-1</En></Box>
      <Path d="M200 164 H270 V72" className={red} width={3} /><Head x={270} y={64} to="up" className={redInk} />
      <He x={180} y={152} bold>עשן</He>
      <Pin x={236} y={184} n={3} />
      <Path d="M153 292 V234" className={green} width={3} /><Head x={153} y={226} to="up" className={greenInk} />
      <Pin x={178} y={254} n={4} />
      <He x={208} y={280} className={greenInk} bold>אוויר חלופי</He>
      <He x={80} y={22} bold>דחיסה</He><He x={270} y={22} bold>שחרור עשן</He>
      <He x={190} y={104}>קומה מעל</He>
      <He x={350} y={318} anchor="start">1 מדפי עשן בראש המדרגות · 2 דלת שנסגרת לבד</He>
      <He x={350} y={336} anchor="start">3 מדף עשן של הקומה · 4 כניסת האוויר ללובי</He>
    </Drawing>
  );
}

/** Where a lift goes when the detector is in an upper lobby, and when it is in the entrance lobby. */
export function LiftInAlarm() {
  const scene = (x: number, title: string, fire: number, target: number) => {
    const y = (f: number) => 214 - f * 27;
    return (
      <g>
        <He x={x + 80} y={16} bold>{title}</He>
        {[0, 1, 2, 3, 4, 5, 6].map((f) => (
          <g key={f}>
            <rect x={x + 34} y={y(f) - 14} width="70" height="25" className={f === fire ? `fill-rose-100 dark:fill-rose-950 ${red}` : `${panel} ${grid}`} strokeWidth={f === fire ? 2 : 1} />
            {f === 0 ? <He x={x + 69} y={y(f) + 3}>כניסה</He> : <En x={x + 69} y={y(f) + 3}>{f}</En>}
          </g>
        ))}
        <rect x={x + 110} y={y(6) - 14} width="26" height="187" className={`fill-none ${line}`} strokeWidth="1.5" />
        <rect x={x + 113} y={y(target) - 11} width="20" height="19" className="fill-emerald-500 stroke-emerald-900" />
        <He x={x + 17} y={y(fire) + 3} bold className={redInk}>עשן</He>
        <He x={x + 17} y={y(target) + 3} bold className={greenInk}>יעד</He>
      </g>
    );
  };
  return (
    <Drawing title="שני מקומות של עשן, שני יעדים" width={W} height={266} label="שני תרשימים של אותה מעלית. בראשון עשן בלובי של קומה 5: המעלית מגיעה לקומת הכניסה ונפתחת. בשני עשן בלובי הכניסה: המעלית מגיעה לקומה 1, אחת מעל הכניסה." note="לפי הערה 21 להוראת נציב 536, גרסה 4, אחרי אימות האזעקה. קומות 7 ו-8 לא צוירו.">
      {scene(196, "עשן בלובי קומה 5", 5, 0)}
      {scene(12, "עשן בלובי הכניסה", 0, 1)}
      <Path d="M180 26 V232" className={grid} width={1} />
      <He x={180} y={256}>הקומה עם העשן מבוטלת, והמעלית לא עוצרת בה</He>
    </Drawing>
  );
}

/** Three stages of commissioning with a gate between each two. */
export function CommissioningStages() {
  const stages: [string, string, string][] = [
    ["לפני הפעלה", "ציוד אחד, בלי מתח", "האם מותר לתת לו מתח?"],
    ["תפקוד", "מערכת אחת, לבדה", "האם היא עושה מה שתוכנן?"],
    ["משולבת", "כל המערכות יחד", "האם אירוע אחד מפעיל את כולן?"],
  ];
  return (
    <Drawing title="שלושה שלבים ושני שערים" width={W} height={300} label="שלושה שלבים מלמעלה למטה. לפני הפעלה: ציוד אחד בלי מתח. אחריו שער ראשון: הליקויים סגורים ויש אישור למתח. תפקוד: מערכת אחת לבדה. אחריו שער שני: אישור לכל מערכת, חשמל קבוע ומשטר הפעלה חתום. משולבת: כל המערכות יחד. מי שנכשל בשער חוזר לשלב שמעליו.">
      {stages.map(([name, what, ask], i) => (
        <g key={name}>
          <Box x={50} y={10 + i * 104} w={260} h={58} />
          <He x={180} y={28 + i * 104} bold size={13}>{name}</He>
          <He x={180} y={44 + i * 104}>{what}</He>
          <He x={180} y={60 + i * 104} className={soft}>{ask}</He>
        </g>
      ))}
      {["הליקויים סגורים, אושר לתת מתח", "אישור לכל מערכת, חשמל קבוע, משטר חתום"].map((t, i) => (
        <g key={t}>
          <Path d={`M180 ${68 + i * 104} V${79 + i * 104} M180 ${101 + i * 104} V${106 + i * 104}`} className={green} width={3} />
          <Head x={180} y={114 + i * 104} to="down" className={greenInk} />
          <He x={180} y={95 + i * 104} bold className={greenInk}>{t}</He>
          <Path d={`M46 ${91 + i * 104} H24 V${40 + i * 104} H40`} className={red} dash="4 3" />
          <Head x={48} y={40 + i * 104} to="right" className={redInk} />
        </g>
      ))}
      <He x={180} y={292} className={redInk}>קו אדום: השער לא נפתח, חוזרים לשלב הקודם</He>
    </Drawing>
  );
}

/** One matrix row becomes one test line per cell, also for the cells with a minus. */
export function MatrixRowToLines() {
  const cells: [string, string, string][] = [
    ["צופרים", "+", "נשמעים בקומה וליד הרכזת"],
    ["כריזה", "+", "ההודעה מובנת בקצה הקומה"],
    ["הפסקת מיזוג", "+", "אין זרימה במפזרים"],
    ["דלתות אש", "+", "נסגרו עד הסוף"],
    ["דלתות מבוקרות", "+", "נפתחות ביד, בלי כרטיס"],
    ["עשן מלובי", "-", "המפוח לא התחיל"],
    ["דחיסת מדרגות", "-", "המפוח לא התחיל"],
    ["מעליות", "-", "ממשיכות בשירות"],
  ];
  return (
    <Drawing title="שורה אחת במטריצה, שמונה שורות בטופס" width={W} height={292} label="האירוע: גלאי שני באותו אזור, קומה 6. לכל תא במטריצה נכתבת שורת בדיקה. חמש פעולות: צופרים, כריזה, הפסקת מיזוג, דלתות אש ודלתות מבוקרות. שלוש בלי פעולה: עשן מהלובי, דחיסת מדרגות ומעליות, וגם אותן בודקים במקום.">
      <He x={180} y={16} bold size={12}>האירוע: גלאי שני באותו אזור, קומה 6</He>
      <He x={350} y={38} anchor="start" className={soft}>המערכת</He><He x={222} y={38} className={soft}>תא</He><He x={186} y={38} anchor="start" className={soft}>מה המשקיף צריך לראות</He>
      {cells.map(([name, sign, see], i) => {
        const y = 46 + i * 29;
        const plus = sign === "+";
        return (
          <g key={name}>
            <rect x="8" y={y} width="344" height="25" rx="4" className={panel} />
            <He x={346} y={y + 17} anchor="start" bold>{name}</He>
            <circle cx="222" cy={y + 12.5} r="9" className={`fill-white dark:fill-slate-900 ${plus ? green : line}`} strokeWidth="1.5" />
            <Path d={plus ? `M217 ${y + 12.5} h10 M222 ${y + 7.5} v10` : `M217 ${y + 12.5} h10`} className={plus ? green : line} />
            <He x={186} y={y + 17} anchor="start" className={plus ? greenInk : soft}>{see}</He>
          </g>
        );
      })}
    </Drawing>
  );
}

/** The state of each supply and system through an alarm and a mains failure; the axis has no times. */
export function AlarmPowerTimeline() {
  const at = [270, 214, 150, 82, 14];
  const row = (y: number, name: string, bars: [number, number][], cls: string): ReactNode => (
    <g>
      <He x={352} y={y + 12} anchor="start">{name}</He>
      <rect x="14" y={y + 1} width="256" height="14" className={panel} />
      {bars.map(([a, b]) => <rect key={a} x={at[b]!} y={y + 1} width={at[a]! - at[b]!} height="14" className={cls} />)}
    </g>
  );
  return (
    <Drawing title="אזעקה, ואז הפסקת חשמל" width={W} height={266} label="ציר זמן מימין לשמאל, בלי שניות. בתחילה יש אזעקה והרשת מזינה. אחר כך הרשת נופלת: תאורת החירום פועלת על סוללה עד שהגנרטור מזין, האזעקה ברכזת נמשכת, והמפוחים עומדים. אחר כך הגנרטור מזין, והמפוחים חוזרים בלי פקודה חדשה. לבסוף הרשת חוזרת, והאזעקה עדיין פעילה." note="המרחקים בציר אינם זמנים. את הזמנים והסדר קובע המתכנן. פס צבוע: פועל או מזין. פס ריק: לא.">
      {["אזעקה", "הרשת נופלת", "הגנרטור מזין", "הרשת חוזרת"].map((t, i) => (
        <g key={t}><Path d={`M${at[i]} 44 V206`} className={i === 1 ? red : grid} dash="4 3" /><Pin x={at[i]!} y={32} n={i + 1} /></g>
      ))}
      {row(50, "הרשת", [[0, 1], [3, 4]], "fill-sky-500/70")}
      {row(76, "הגנרטור", [[2, 3]], "fill-amber-500/80")}
      {row(102, "האזעקה", [[0, 4]], "fill-rose-500/70")}
      {row(128, "מפוחים", [[0, 1], [2, 4]], "fill-emerald-500/70")}
      {row(154, "תאורה בסוללה", [[1, 2]], "fill-violet-500/70")}
      <He x={180} y={16} className={soft}>הזמן מתקדם מימין לשמאל</He>
      <He x={350} y={226} anchor="start">1 זרימה במתזים · 2 הרשת נופלת · 3 הגנרטור מזין</He>
      <He x={350} y={244} anchor="start">4 הרשת חוזרת, והאזעקה עדיין פעילה</He>
    </Drawing>
  );
}

/** Where people stand on the day of the integrated test. */
export function TestDayPosts() {
  const floors: [string, number][] = [["גג", 30], ["קומה 6", 78], ["קומת קרקע", 146], ["P1", 194]];
  return (
    <Drawing title="שש עמדות, ערוץ קשר אחד" width={W} height={286} label="חתך של הבניין עם שש עמדות. 1 ליד הרכזת בקומת הקרקע. 2 בקומת האירוע, קומה 6. 3 בלובי הכניסה ליד המעליות. 4 על הגג ליד המפוחים. 5 בחדר החשמל ב-P1. 6 בחדר המשאבות ב-P1.">
      {floors.map(([name, y]) => (
        <g key={name}>
          <rect x="84" y={y} width="190" height={name === "גג" ? 30 : 40} className={name === "קומה 6" ? `fill-rose-100 dark:fill-rose-950 ${red}` : `${panel} ${line}`} strokeWidth="1.5" />
          {name === "P1" ? <En x={312} y={y + 24}>P1</En> : <He x={312} y={y + (name === "גג" ? 19 : 24)} bold>{name}</He>}
        </g>
      ))}
      <Path d="M84 60 V78 M274 60 V78 M84 118 V146 M274 118 V146 M84 186 V194 M274 186 V194" dash="3 3" />
      <Path d="M20 186 H84 M274 186 H346" width={2} />
      <Pin x={106} y={45} n={4} /><He x={190} y={49}>מפוחים ומדפים</He>
      <Pin x={106} y={98} n={2} /><He x={190} y={102} bold className={redInk}>האירוע: כאן מפעילים גלאי</He>
      <Pin x={256} y={166} n={1} /><He x={220} y={170}>רכזת</He>
      <Pin x={106} y={166} n={3} /><He x={146} y={170}>מעליות</He>
      <Pin x={256} y={214} n={5} /><He x={220} y={218}>חשמל</He>
      <Pin x={106} y={214} n={6} /><He x={146} y={218}>משאבות</He>
      <He x={180} y={256}>המספרים לפי הטבלה. קומות 1 עד 5, 7 ו־8 לא צוירו</He>
      <He x={180} y={274} className={soft}>כל עמדה מדווחת מה רואים, ולא מה הבינו</He>
    </Drawing>
  );
}

/** Three nested circles of effect: the repaired part, its group, the whole regime. */
export function RetestScope() {
  const ring = (inset: number, y: number, h: number, cls: string, title: string, sub: string) => (
    <g>
      <rect x={10 + inset} y={y} width={340 - 2 * inset} height={h} rx="12" className={`fill-none ${cls}`} strokeWidth="2.5" />
      <He x={180} y={y + 20} bold size={12}>{title}</He>
      <He x={180} y={y + 36} className={soft}>{sub}</He>
    </g>
  );
  return (
    <Drawing title="מה התיקון יכול היה לקלקל" width={W} height={232} label="שלוש מסגרות, אחת בתוך השנייה. החיצונית: הוחלפה הרכזת, בודקים את משטר ההפעלה כולו. האמצעית: השתנה תכנות של קבוצה, בודקים את כל הקבוצה ואת כל האירועים שלה. הפנימית: הוחלף מנעול בדלת אחת, בודקים את הדלת הזאת." note="ההיקפים הם הצעה שלנו. את ההיקף מסכמים בכתב עם המעבדה והמתכנן.">
      {ring(0, 10, 210, red, "הוחלפה הרכזת", "כל משטר ההפעלה, בידי מעבדה מוכרת")}
      {ring(24, 62, 144, blue, "השתנה תכנות של קבוצה", "כל הדלתות בקבוצה, כל האירועים שלה")}
      {ring(48, 114, 78, green, "הוחלף מנעול בדלת אחת", "הדלת הזאת, בשני אירועים")}
      <He x={180} y={176} bold className={greenInk}>ונעילה חוזרת אחרי איפוס</He>
    </Drawing>
  );
}
