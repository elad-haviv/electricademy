import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the hvac and water modules. All values belong to the companion building or are marked as an example. */

/** Who makes the cooling, who carries it and who hands it out. */
export function HvacBuildingMap() {
  const fcu = (x: number, y: number) => <Box key={`${x}-${y}`} x={x} y={y} w={40} h={20}><En x={x + 20} y={y + 14} size={10}>FCU</En></Box>;
  return (
    <Drawing title="מפת המיזוג של בניין הליווי" width={W} height={372} label="חתך בבניין. על הגג שני צ'ילרים, CH-1 ו-CH-2, משאבות CHWP ויחידת אוויר צח AHU-R1. מהמשאבות יורד קו מים מקוררים אל מפוחי הנחשון בתקרות קומות 1 עד 8. מיחידת האוויר יורדת תעלת אוויר צח לאותן קומות. על הגג הנמוך יחידת VRF-S, וממנה קו קרר אל המסחר בקומת הקרקע. בחניון מפוחי PF-1 ו-PF-2." note="נתוני הדוגמה. בציור שתי קומות מתוך שמונה. קו המים מייצג אספקה וחזרה יחד.">
      <Box x={36} y={20} w={76} h={36}><En x={74} y={35} size={10}>CH-1, CH-2</En><He x={74} y={49} size={10}>צ׳ילרים</He></Box>
      <Box x={122} y={20} w={56} h={36}><En x={150} y={35} size={10}>CHWP</En><He x={150} y={49} size={10}>משאבות</He></Box>
      <Box x={190} y={20} w={62} h={36}><En x={221} y={35} size={10}>AHU-R1</En><He x={221} y={49} size={10}>אוויר צח</He></Box>
      <Path d="M112 38 H122" className={blue} width={3} />
      <Path d="M24 64 H262 V232 H344 V332 H24 Z M24 148 H262 M24 232 H262 M24 284 H344" />
      <Path d="M150 56 V196 M70 112 H150 M70 196 H150" className={blue} width={3} />
      <Path d="M236 56 V212 M178 92 H236 M178 176 H236" className={green} width={5} />
      {[[40, 102], [90, 102], [40, 186], [90, 186]].map(([x, y]) => fcu(x!, y!))}
      <Head x={172} y={92} to="left" className={greenInk} /><Head x={172} y={176} to="left" className={greenInk} />
      <He x={94} y={82}>קומה</He><En x={74} y={82}>8</En>
      <He x={94} y={166}>קומה</He><En x={74} y={166}>1</En>
      <He x={196} y={142} size={10} className={soft}>ועוד שש קומות</He>
      <Box x={276} y={194} w={58} h={36}><En x={305} y={209} size={10}>VRF-S</En><He x={305} y={223} size={10}>גג נמוך</He></Box>
      <Path d="M305 230 V262 H250" className={red} width={3} />
      <Box x={176} y={250} w={74} h={24}><He x={213} y={266} size={10}>יחידת פנים</He></Box>
      <He x={94} y={264}>קרקע: מסחר</He>
      <Box x={176} y={296} w={94} h={24}><En x={223} y={312} size={10}>PF-1, PF-2</En></Box>
      <He x={94} y={312}>חניון</He>
      <Path d="M340 352 H322" className={blue} width={3} /><He x={316} y={356} anchor="start" className={blueInk}>מים מקוררים</He>
      <Path d="M226 352 H208" className={green} width={5} /><He x={202} y={356} anchor="start" className={greenInk}>אוויר צח</He>
      <Path d="M126 352 H108" className={red} width={3} /><He x={102} y={356} anchor="start" className={redInk}>קרר</He>
    </Drawing>
  );
}

/** A fire damper in its wall, with the two openings that let a person reach it. */
export function FireDamperSection() {
  return (
    <Drawing title="מדף אש בקיר, חתך מהצד" width={W} height={236} label="תעלת אוויר אופקית עוברת בקיר אש. להב המדף נמצא בתוך עובי הקיר, ומסביב לתעלה אטימה. בתחתית התעלה, ליד הקיר, דלת גישה. מתחתיה, בתקרה המונמכת, פתח ביקורת. חץ מראה את הדרך של היד מהחדר אל המדף." note="ציור עקרוני. פרטי ההתקנה נקבעים בתיק היצרן ובתוכנית.">
      <Path d="M10 18 H350" width={4} />
      <He x={346} y={36} anchor="start" className={soft}>תקרת בטון</He>
      <rect x="150" y="20" width="36" height="196" className={`fill-slate-300 dark:fill-slate-600 ${line}`} strokeWidth="1.5" />
      <rect x="150" y="62" width="36" height="66" className="fill-rose-200 dark:fill-rose-900" />
      <rect x="10" y="70" width="340" height="50" className={`${panel} ${line}`} strokeWidth="1.5" />
      <Path d="M150 70 V120 M186 70 V120" dash="3 3" width={1.5} />
      <Path d="M168 74 V116" className={red} width={5} />
      <circle cx="168" cy="95" r="4" className="fill-slate-900 dark:fill-slate-100" />
      <Path d="M44 95 H108" className={blue} /><Head x={116} y={95} to="right" className={blueInk} />
      <He x={76} y={88} className={blueInk}>אוויר</He>
      <Path d="M10 172 H150 M186 172 H216 M266 172 H350" width={4} />
      <Path d="M218 120 H262" className={green} width={5} /><Path d="M218 172 H264" className={green} width={5} dash="8 4" />
      <Path d="M241 214 V132" dash="4 3" className={green} /><Head x={241} y={126} to="up" className={greenInk} />
      <He x={76} y={192} className={soft}>תקרה מונמכת</He>
      <He x={168} y={230} bold>קיר אש</He>
      <Pin x={168} y={50} n={1} /><Pin x={138} y={56} n={2} /><Pin x={280} y={132} n={3} /><Pin x={282} y={188} n={4} />
    </Drawing>
  );
}

/** Fall of the condensate pipe of floor 3 against the room it has. */
export function CondensateFall() {
  return (
    <Drawing title="קומה 3: צינור העיבוי מול חלל התקרה" width={W} height={232} label="מימין מפוח נחשון עם מגש ומחסום ריח. ממנו יורד צינור שמאלה לאורך 14 מטר עד הפיר. בשיפוע של אחוז אחד הוא צריך לרדת 14 סנטימטר, אבל עד התקרה המונמכת יש רק 11 סנטימטר, ולכן קצהו חוצה את קו התקרה לפני הפיר." note="נתוני הדוגמה. הגובה מוגזם ביחס לאורך.">
      <Path d="M10 20 H350" width={4} /><He x={200} y={38} className={soft}>תקרת בטון</He>
      <Box x={300} y={30} w={50} h={34}><En x={325} y={51} size={10}>FCU</En></Box>
      <Path d="M312 64 V94 q0 8 -8 8 t-8 -8 V78 H290" className={blue} width={4} />
      <He x={346} y={118} anchor="start" className={blueInk}>מחסום ריח</He>
      <Path d="M290 78 L50 148" className={blue} width={4} />
      <rect x="10" y="22" width="36" height="180" className={`${panel} ${line}`} strokeWidth="1.5" /><He x={28} y={92} bold>פיר</He>
      <Path d="M48 133 H350" className={red} width={3} dash="8 4" />
      <He x={346} y={150} anchor="start" className={redInk}>פני התקרה המונמכת</He>
      <Path d="M54 78 H284" dash="2 4" width={1} />
      <Path d="M174 81 V130" className={red} width={1.5} /><En x={170} y={98} anchor="end" className={redInk} size={12}>11 cm</En>
      <Path d="M66 81 V141" className={blue} width={1.5} /><En x={72} y={110} anchor="start" className={blueInk} size={12}>14 cm</En>
      <Path d="M50 182 H290 M50 176 V188 M290 176 V188" width={1.5} /><En x={170} y={176} size={12}>14 m</En>
      <He x={170} y={206}>האורך עד הפיר</He>
    </Drawing>
  );
}

const DIFFUSERS: [string, number][] = [["D5-1", -2.5], ["D5-2", 5.0], ["D5-3", -15.3], ["D5-4", -6.0], ["D5-5", 6.7], ["D5-6", -5.0]];

/** Deviation of each diffuser on floor 5 against the tolerance of the example specification. */
export function BalancingDeviations() {
  const x = (p: number) => 196 + p * 7;
  return (
    <Drawing title="קומה 5: סטייה של כל מפזר" width={W} height={222} label="שישה עמודות אופקיות סביב אפס. D5-1 מינוס 2.5 אחוז, D5-2 פלוס 5.0, D5-3 מינוס 15.3, D5-4 מינוס 6.0, D5-5 פלוס 6.7, D5-6 מינוס 5.0. התחום המותר בין מינוס 10 לפלוס 10. רק D5-3 מחוץ לתחום." note="נתוני הדוגמה. התחום הוא לפי מפרט הדוגמה.">
      <rect x={x(-10)} y="24" width="140" height="164" className="fill-emerald-100 dark:fill-emerald-950" />
      {[-10, 0, 10].map((p) => <g key={p}><Path d={`M${x(p)} 24 V188`} className={p ? green : line} width={1.5} dash={p ? "4 3" : undefined} /><En x={x(p)} y={16} className={soft}>{p > 0 ? `+${p}%` : `${p}%`}</En></g>)}
      {DIFFUSERS.map(([name, p], i) => {
        const y = 32 + i * 26;
        const bad = Math.abs(p) > 10;
        return (
          <g key={name}>
            <En x={8} y={y + 12} anchor="start">{name}</En>
            <rect x={Math.min(x(0), x(p))} y={y} width={Math.abs(p) * 7} height="16" className={bad ? "fill-rose-600 dark:fill-rose-500" : "fill-brand-600 dark:fill-brand-400"} />
            <En x={352} y={y + 12} anchor="end" className={bad ? redInk : undefined}>{`${p > 0 ? "+" : ""}${p.toFixed(1)}%`}</En>
          </g>
        );
      })}
      <He x={196} y={210}>הירוק: התחום לפי מפרט הדוגמה</He>
    </Drawing>
  );
}

/** Pressure and temperature during a water test: a cooling pipe against a leaking one. */
export function PressureTestCurve() {
  const x = (t: number) => 46 + t * 1.8;
  const y = (p: number) => 130 - (p - 11) * 88;
  const ty = (c: number) => 232 - (c - 23.8) * 200;
  return (
    <Drawing title="לחץ וטמפרטורה לאורך הבדיקה" width={W} height={290} label="גרף עליון: לחץ בבר מול זמן בדקות. ב-40 הדקות הראשונות הלחץ יורד ומושלם פעמיים ל-12.0, וזה שלב ההתייצבות. מדקה 40 שני מקרים. קו מלא: ירידה ל-11.8 עד דקה 100 ואז קו אופקי. קו מקווקו: ירידה קבועה עד 11.1 בדקה 160. גרף תחתון: הטמפרטורה יורדת מ-24.0 ל-23.9 מעלות עד דקה 100 ואז קבועה." note="מספרי הגרף הם דוגמה להמחשה, בצינור מתכת.">
      <rect x={x(0)} y="30" width={x(40) - x(0)} height="112" className="fill-amber-100 dark:fill-amber-950" />
      <He x={x(20)} y={22}>התייצבות</He><He x={x(100)} y={22}>נספר זמן הבדיקה</He>
      {[11, 11.5, 12].map((p) => <g key={p}><Path d={`M${x(0)} ${y(p)} H${x(168)}`} className={grid} width={1} /><En x={40} y={y(p) + 4} anchor="end" className={soft}>{p.toFixed(1)}</En></g>)}
      <En x={8} y={28} anchor="start" className={soft}>bar</En>
      <Path d={`M${x(0)} ${y(12)} L${x(15)} ${y(11.6)} V${y(12)} L${x(30)} ${y(11.85)} V${y(12)} H${x(40)}`} className={line} width={2.5} />
      <Path d={`M${x(40)} ${y(12)} L${x(100)} ${y(11.8)} H${x(160)}`} className={blue} width={3} />
      <Path d={`M${x(40)} ${y(12)} L${x(160)} ${y(11.1)}`} className={red} width={3} dash="7 4" />
      <He x={x(134)} y={y(11.8) - 8} bold className={blueInk}>מקרה א</He>
      <He x={x(104)} y={y(11.25)} bold className={redInk}>מקרה ב</He>
      <Path d={`M${x(40)} 30 V240`} dash="3 3" width={1.5} />
      {[23.8, 24].map((c) => <g key={c}><Path d={`M${x(0)} ${ty(c)} H${x(168)}`} className={grid} width={1} /><En x={40} y={ty(c) + 4} anchor="end" className={soft}>{c.toFixed(1)}</En></g>)}
      <En x={8} y={174} anchor="start" className={soft}>°C</En>
      <Path d={`M${x(0)} ${ty(24)} H${x(40)} L${x(100)} ${ty(23.9)} H${x(160)}`} className={green} width={2.5} />
      <He x={x(120)} y={ty(24) - 8} className={greenInk}>טמפרטורת הצינור, בשני המקרים</He>
      {[0, 40, 100, 160].map((t) => <En key={t} x={x(t)} y={254} className={soft}>{t}</En>)}
      <He x={196} y={276} className={soft}>דקות מתחילת הבדיקה</He>
    </Drawing>
  );
}

/** Water runs back into the drinking system when the supply pressure falls. */
export function BackflowScene() {
  const scene = (y: number, title: string, back: boolean) => {
    const c = back ? red : blue;
    const ink = back ? redInk : blueInk;
    return (
      <g>
        <He x={350} y={y} anchor="start" bold>{title}</He>
        <Path d={`M10 ${y + 32} H330`} className={c} width={5} />
        <Head x={back ? 24 : 70} y={y + 20} to={back ? "left" : "right"} className={ink} /><Path d={back ? `M30 ${y + 20} H66` : `M26 ${y + 20} H62`} className={c} />
        <Path d={`M120 ${y + 32} V${y + 82}`} className={c} width={4} />
        <path d={`M90 ${y + 62} l6 40 h48 l6 -40`} className={`fill-amber-200 dark:fill-amber-900 ${line}`} strokeWidth="1.5" />
        <Path d={`M120 ${y + 34} V${y + 88}`} className={c} width={4} />
        <Head x={132} y={back ? y + 42 : y + 58} to={back ? "up" : "down"} className={ink} />
        <He x={84} y={y + 84} anchor="start">דלי כימיקל</He>
        <Path d={`M270 ${y + 32} V${y + 62} h14 v8`} className={c} width={4} />
        <He x={264} y={y + 84} anchor="middle">ברז שתייה</He>
        <He x={210} y={y + 24} className={ink}>{back ? "אין לחץ" : "יש לחץ"}</He>
      </g>
    );
  };
  return (
    <Drawing title="אותו צינור גמיש, שני מצבים" width={W} height={256} label="למעלה: יש לחץ בקו, והמים זורמים מהרשת אל צינור גמיש שטבול בדלי כימיקל ואל ברז שתייה. למטה: הלחץ ברשת נפל, הזרימה התהפכה, והנוזל מהדלי נשאב אל קו השתייה." note="ציור עקרוני. מכשיר מונע זרימה חוזרת או מרווח אוויר חוסמים את הדרך הזאת.">
      {scene(16, "יום רגיל", false)}
      <line x1="15" x2="345" y1="126" y2="126" className={grid} />
      {scene(144, "פיצוץ בקו ברחוב", true)}
    </Drawing>
  );
}

/** Long profile of an 18 m drain with a sag that holds water. */
export function DrainSagProfile() {
  const x = (m: number) => 40 + m * 16.4;
  const y = (cm: number) => 44 + cm * 4;
  const straight = (m: number) => (m * 30) / 18;
  return (
    <Drawing title="פרופיל הקו: שיפוע אחיד מול ביצוע" width={W} height={250} label="קו ניקוז באורך 18 מטר יורד 30 סנטימטר. הקו המקווקו ישר, בשיפוע אחיד. הקו שבוצע שוקע בין 10 ל-13 מטר, והנקודה הנמוכה שלו במטר 11.4. בשקע עומדים מים בין מטר 10.9 למטר 13." note="דוגמה. הגובה מוגזם ביחס לאורך. הציור מראה את תחתית הצינור.">
      <path d={`M${x(10.875)} ${y(21.7)} L${x(11.4)} ${y(24.7)} L${x(13)} ${y(21.7)} Z`} className="fill-brand-300 dark:fill-brand-700" />
      <Path d={`M${x(0)} ${y(0)} L${x(18)} ${y(30)}`} dash="5 4" className={green} />
      <Path d={`M${x(0)} ${y(0)} L${x(10)} ${y(straight(10))} L${x(11.4)} ${y(24.7)} L${x(13)} ${y(straight(13))} L${x(18)} ${y(30)}`} width={3} />
      <Path d={`M${x(18)} ${y(0)} V${y(30) - 4}`} width={1.5} /><Path d={`M${x(0)} ${y(0)} H${x(18)}`} dash="2 4" width={1} />
      <En x={x(18) - 6} y={y(11)} anchor="end" size={12}>30 cm</En>
      <Path d={`M${x(11.4)} ${y(24.7) + 4} V186`} className={red} width={1.5} dash="3 3" />
      <He x={x(11.4)} y={200} bold className={redInk}>השקע</He>
      <He x={x(4)} y={y(0) - 10} className={greenInk}>מקווקו: שיפוע אחיד</He>
      <He x={x(3.6)} y={y(20)}>רציף: מה שבוצע</He>
      <Path d={`M${x(0)} 212 H${x(18)}`} />
      {[0, 5, 10, 15, 18].map((m) => <g key={m}><Path d={`M${x(m)} 209 V215`} /><En x={x(m)} y={228} className={soft}>{m}</En></g>)}
      <He x={188} y={244} className={soft}>מטרים מתחילת הקו</He>
    </Drawing>
  );
}

/** The hot-water loop with the points where temperature is measured. */
export function HotWaterLoop() {
  return (
    <Drawing title="לולאת המים החמים ונקודות המדידה" width={W} height={296} label="מאגר HW-1 במרתף P1. ממנו עולה קו אספקה עד קומה 8, וקו סחרור יורד חזרה דרך משאבה HP-1. נקודה 1 ביציאה מהמאגר, נקודה 2 בחזרה לפני המאגר, נקודה 3 בענף הרחוק לפני שסתום הערבוב, נקודה 4 במקלחת אחרי השסתום, נקודה 5 בברז הקרוב." note="ציור עקרוני של מערכת הדוגמה.">
      <Path d="M20 226 H340" dash="6 4" width={1.5} /><He x={336} y={220} anchor="start" className={soft}>קרקע</He><He x={300} y={278} className={soft}>מרתף</He><En x={270} y={278} className={soft}>P1</En>
      <Box x={24} y={236} w={82} h={48}><En x={65} y={256}>HW-1</En><He x={65} y={273}>מאגר חם</He></Box>
      <Path d="M62 236 V44 H210" className={red} width={4} />
      <Path d="M210 44 V262 H106" className={blue} width={4} />
      <Head x={62} y={130} to="up" className={redInk} /><Head x={210} y={150} to="down" className={blueInk} />
      <circle cx="176" cy="262" r="13" className={`${panel} ${line}`} strokeWidth="2" /><Head x={168} y={262} to="left" />
      <En x={176} y={292} size={10}>HP-1</En>
      <He x={70} y={150} anchor="end" className={redInk}>אספקה</He><He x={204} y={170} anchor="start" className={blueInk}>חזרה</He>
      <Path d="M208 44 H232 V72 H252" className={red} width={3} />
      <Box x={252} y={58} w={40} h={28}><He x={272} y={76} size={10}>ערבוב</He></Box>
      <Path d="M292 72 H322 V92" width={3} /><path d="M314 92 h16 l5 9 h-26 z" className="fill-slate-600 dark:fill-slate-300" />
      <He x={322} y={116}>מקלחת</He>
      <He x={318} y={28} className={soft}>קומה</He><En x={294} y={28} className={soft}>8</En>
      <Path d="M62 194 H112 V206" className={red} width={3} /><He x={122} y={210} anchor="end" size={10}>ברז קרוב</He>
      <Pin x={62} y={214} n={1} /><Pin x={132} y={262} n={2} /><Pin x={232} y={56} n={3} /><Pin x={322} y={78} n={4} /><Pin x={92} y={194} n={5} />
    </Drawing>
  );
}

/** The gas route of the restaurant and, below it, who does what and in what order. */
export function GasWhoDoesWhat() {
  const row = (y: number, n: number, who: string, what: string) => (
    <g>
      <Pin x={338} y={y} n={n} />
      <He x={322} y={y + 4} anchor="start" bold>{who}</He>
      <He x={190} y={y + 4} anchor="start">{what}</He>
    </g>
  );
  const part = (x: number, t: string) => <Box x={x} y={44} w={62} h={32}><He x={x + 31} y={64}>{t}</He></Box>;
  return (
    <Drawing title="המסעדה: תוואי הגז, ומי עושה מה" width={W} height={258} label="למעלה, מימין לשמאל: צובר מחוץ לבניין, ברז ראשי, קיר הבניין, מונה, ומכשירי המטבח. למטה שלושה שלבים לפי הסדר: מתקין בעל רישיון בונה, מעבדה מאושרת בודקת, ספק הגז עושה בדיקה ראשונה ומספק. המפקח בודק רישיון, תוואי, גישה ומסמכים, ואינו נוגע במערכת." note="ציור עקרוני. גבול הבעלות על הציוד נקבע גם בהסכם עם ספק הגז.">
      <Path d="M300 60 H20" className={red} width={4} />
      {part(284, "צובר")}{part(206, "ברז ראשי")}{part(104, "מונה")}{part(14, "מכשירים")}
      <Path d="M187 20 V94" width={6} />
      <He x={194} y={28} anchor="end" className={soft}>מחוץ לבניין</He><He x={180} y={28} anchor="start" className={soft}>בתוך הבניין</He>
      <line x1="15" x2="345" y1="108" y2="108" className={grid} />
      {row(130, 1, "מתקין בעל רישיון", "בונה לפי התוכנית")}
      {row(158, 2, "מעבדה מאושרת", "בודקת את המערכת")}
      {row(186, 3, "ספק הגז", "בדיקה ראשונה, ואז אספקה")}
      <rect x="10" y="206" width="340" height="42" rx="6" className={`fill-none ${green}`} strokeWidth="2" />
      <He x={322} y={224} anchor="start" bold className={greenInk}>המפקח, לאורך כל הדרך</He>
      <He x={322} y={240} anchor="start">רישיון, תוואי, גישה ומסמכים. ידיים לא על הברז</He>
    </Drawing>
  );
}
