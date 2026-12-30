import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the BMS, communications and handover lessons. */

/** Power and communications in one service duct: section with and without a partition, and the crossing seen from above. */
export function PowerCommsDuct() {
  const power = (x: number, y: number) => <circle key={`${x}-${y}`} cx={x} cy={y} r="8" className="fill-rose-600 stroke-rose-900 dark:stroke-rose-200" strokeWidth="1.5" />;
  const data = (x: number, y: number) => <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" className="fill-brand-500 stroke-brand-900 dark:stroke-brand-100" strokeWidth="1.2" />;
  return (
    <Drawing title="תעלה אחת, שני שירותים" width={W} height={286} label="למעלה שני חתכים של תעלה. בחתך הימני כבלי תקשורת מונחים בין כבלי הכוח בלי הפרדה, וזה פסול. בחתך השמאלי מחיצה מלאה מפרידה בין כבלי הכוח לכבלי התקשורת. למטה מבט מלמעלה: המחיצה נמשכת לכל אורך התעלה, וכבל תקשורת אחד חוצה את כבלי הכוח בניצב רק כדי לצאת מהתעלה." note="לפי תקנות החשמל (התקנת כבלים במתח שאינו עולה על 1000 וולט), תקנה 27(א).">
      <He x={270} y={18} bold className={redInk}>חתך: בלי הפרדה</He>
      <Path d="M200 32 V88 H340 V32" width={3} />
      {[218, 250, 282, 320].map((x) => power(x, 78))}
      {[234, 266, 300].map((x) => data(x, 80))}
      {[226, 243, 258, 291].map((x) => data(x, 64))}
      <He x={90} y={18} bold className={greenInk}>חתך: מחיצה מלאה</He>
      <Path d="M20 32 V88 H160 V32" width={3} />
      <Path d="M98 32 V88" width={3} className={green} />
      {[114, 132, 150].map((x) => power(x, 78))}
      {[30, 42, 54, 66, 78].map((x) => data(x, 82))}
      {[36, 48, 60].map((x) => data(x, 71))}
      <line x1="15" x2="345" y1="106" y2="106" className={grid} />
      <He x={350} y={126} anchor="start" bold>מבט מלמעלה</He>
      <rect x="15" y="138" width="330" height="70" className={`${panel} ${line}`} strokeWidth="1.5" />
      {[150, 162].map((y) => <Path key={y} d={`M15 ${y} H345`} className={red} width={5} />)}
      <Path d="M15 176 H345" className={green} width={3} />
      {[188, 198].map((y) => <Path key={y} d={`M15 ${y} H${y === 188 ? 120 : 345}`} className={blue} width={2.5} />)}
      <Path d="M120 188 V226" className={blue} width={2.5} />
      <Path d="M250 198 V138" className={blue} width={2.5} />
      <Path d="M250 138 V124" className={blue} width={2.5} />
      <Head x={250} y={118} to="up" className={blueInk} />
      <Head x={120} y={232} to="down" className={blueInk} />
      <He x={240} y={130} anchor="start" className={blueInk}>חציה ביציאה</He>
      <He x={108} y={226} anchor="start" className={blueInk}>יציאה בלי חציה</He>
      <g>
        <Path d="M326 250 H346" className={red} width={5} /><He x={320} y={254} anchor="start">כוח</He>
        <Path d="M250 250 H270" className={blue} width={2.5} /><He x={244} y={254} anchor="start">תקשורת, פיקוד וסיבים</He>
        <Path d="M84 250 H104" className={green} width={3} /><He x={78} y={254} anchor="start">מחיצה</He>
      </g>
      <He x={180} y={276} className={soft}>המחיצה נמשכת לכל אורך התעלה</He>
    </Drawing>
  );
}

/** Three interfaces between a system and the BMS, with the line where one contractor ends and the other begins. */
export function InterfaceBoundary() {
  const row = (y: number, name: string, who: string, proto: string, sub: string, passes: string) => (
    <g>
      <Box x={254} y={y} w={94} h={44}><He x={301} y={y + 18} bold>{name}</He><He x={301} y={y + 34} size={10}>{who}</He></Box>
      <Path d={`M254 ${y + 22} H106`} className={blue} width={2.5} />
      <Head x={106} y={y + 22} to="left" className={blueInk} />
      <circle cx="180" cy={y + 22} r="5" className="fill-amber-300 stroke-amber-800" strokeWidth="1.5" />
      <En x={218} y={y + 14} size={10}>{proto}</En>
      <He x={218} y={y + 38} size={10} className={soft}>{sub}</He>
      <He x={350} y={y + 60} anchor="start" size={10} className={soft}>{passes}</He>
    </g>
  );
  return (
    <Drawing title="היכן נגמר קבלן אחד ומתחיל השני" width={W} height={284} label="שלוש מערכות מחוברות אל בקרת המבנה. הצ'ילר של קבלן המיזוג מחובר ב-BACnet/IP. המונים של קבלן החשמל מחוברים ב-Modbus RTU. רכזת הגילוי של קבלן הגילוי מחוברת במגעים יבשים. בכל קו מסומנת נקודת החיבור, הגבול בין שני הקבלנים." note="הממשקים לפי בניין הליווי. חלוקת האחריות היא דוגמה, והיא נקבעת בחוזים.">
      <Box x={12} y={34} w={94} h={204}><En x={59} y={124} size={14}>BMS</En><He x={59} y={144}>קבלן הבקרה</He></Box>
      <Path d="M180 28 V248" dash="5 4" className={red} width={1.5} />
      <He x={180} y={18} bold className={redInk}>נקודת החיבור</He>
      {row(34, "צ'ילר", "קבלן המיזוג", "BACnet/IP", "קו רשת", "עוברים ערכים, מצבים ופקודות")}
      {row(112, "מונים", "קבלן החשמל", "Modbus RTU", "קו טורי", "עוברים מספרים בלי שם ובלי יחידה")}
      {row(190, "רכזת גילוי", "קבלן הגילוי", "NO / NC", "מגע יבש", "עובר מצב אחד לכל מגע")}
      <circle cx="342" cy="270" r="5" className="fill-amber-300 stroke-amber-800" strokeWidth="1.5" />
      <He x={330} y={274} anchor="start">כאן רושמים: מי מספק, מי מחבר, מי בודק</He>
    </Drawing>
  );
}

/** One reading from the sensor to the screen, and one command from the screen to moving air. */
export function PointRoute() {
  const chain = (y: number, items: [string, string][], to: "left" | "right", first: number) => items.map(([a, b], i) => {
    const x = 268 - i * 86;
    return (
      <g key={a}>
        <Box x={x} y={y} w={74} h={44}><He x={x + 37} y={y + 19} bold>{a}</He><He x={x + 37} y={y + 35} size={10}>{b}</He></Box>
        <Pin x={x + 37} y={y - 4} n={to === "left" ? first + i : first + 3 - i} />
        {i < 3 && (to === "left" ? <g><Path d={`M${x} ${y + 22} H${x - 8}`} className={blue} /><Head x={x - 12} y={y + 22} to="left" className={blueInk} /></g> : <g><Path d={`M${x - 12} ${y + 22} H${x - 4}`} className={red} /><Head x={x} y={y + 22} to="right" className={redInk} /></g>)}
      </g>
    );
  });
  return (
    <Drawing title="הדרך של נקודה אחת, לשני הכיוונים" width={W} height={290} label="שרשרת עליונה, מדידה: מהחיישן אל כניסת הבקר, אל הנקודה בשרת ואל המסך. שרשרת תחתונה, פקודה: מהמסך אל הבקר, אל המגען ואל המפוח. מהאוויר שזז חוזר קו משוב נפרד מחיישן זרימה אל הבקר. שמונה חוליות ממוספרות, ובכל אחת יכולה להיות טעות.">
      <He x={350} y={16} anchor="start" bold className={blueInk}>מדידה: מהשטח אל המסך</He>
      {chain(40, [["חיישן", "מיקום, תחום"], ["כניסה", "סוג האות"], ["שרת", "שם, יחידה"], ["מסך", "ציוד נכון"]], "left", 1)}
      <line x1="15" x2="345" y1="102" y2="102" className={grid} />
      <He x={350} y={122} anchor="start" bold className={redInk}>פקודה: מהמסך אל השטח</He>
      {chain(146, [["מפוח", "כיוון סיבוב"], ["מגען", "ידני, אוטומטי"], ["בקר", "כיוון פעולה"], ["מסך", "הרשאה"]], "right", 5)}
      <Path d="M305 190 V228" className={green} /><He x={296} y={214} anchor="start" size={10} className={greenInk}>האוויר זז</He>
      <Box x={262} y={228} w={86} h={28}><He x={305} y={246}>חיישן זרימה</He></Box>
      <Path d="M262 242 H133 V200" className={green} dash="5 4" /><Head x={133} y={192} to="up" className={greenInk} />
      <He x={196} y={234} className={greenInk}>משוב מהשטח</He>
      <He x={180} y={278} className={soft}>כל מספר הוא מקום שבו הנקודה יכולה לטעות</He>
    </Drawing>
  );
}

/** Average load between 01:00 and 05:00 against the list of equipment that should be on. The area is energy. */
export function NightLoad() {
  const x = (h: number) => 46 + h * 48;
  const y = (kw: number) => 190 - kw * 3;
  return (
    <Drawing title="העומס בלילה, מול מה שאמור לעבוד" width={W} height={254} label="גרף של הספק בקילוואט מול שעות הלילה. בין 01:00 ל-05:00 העומס הממוצע שנמדד במונה הראשי הוא 46 קילוואט. רשימת הציוד שאמור לעבוד בלילה מסתכמת ב-28 קילוואט. הפער הוא 18 קילוואט במשך ארבע שעות." note="נתוני הדוגמה של בניין הליווי. הקו הוא ממוצע של ארבע השעות, ולא מדידה של כל רגע.">
      {[0, 10, 20, 30, 40].map((k) => <g key={k}><line x1="46" x2="342" y1={y(k)} y2={y(k)} className={grid} /><En x={40} y={y(k) + 4} anchor="end" size={10} className={soft}>{k}</En></g>)}
      <rect x={x(1)} y={y(28)} width={x(5) - x(1)} height={y(0) - y(28)} className="fill-brand-200 dark:fill-brand-900" />
      <rect x={x(1)} y={y(46)} width={x(5) - x(1)} height={y(28) - y(46) - 2} className="fill-rose-200 dark:fill-rose-950" />
      <Path d={`M${x(1)} ${y(46)} H${x(5)}`} className={red} width={3} />
      <Path d={`M${x(1)} ${y(28)} H${x(5)}`} className={blue} width={3} />
      <En x={x(3) - 20} y={y(46) - 7} size={12} className={redInk}>46 kW</En><He x={x(3) + 26} y={y(46) - 7} bold className={redInk}>נמדד</He>
      <En x={x(3)} y={y(37) + 4} size={12} className={redInk}>18 kW</En>
      <En x={x(3) - 44} y={y(14) + 4} size={12} className={blueInk}>28 kW</En><He x={x(3) + 28} y={y(14) + 4} bold className={blueInk}>לפי הרשימה</He>
      <Path d={`M46 ${y(0)} H342`} />
      {[0, 1, 2, 3, 4, 5, 6].map((h) => <En key={h} x={x(h)} y={208} size={10} className={soft}>{`0${h}:00`}</En>)}
      <En x={26} y={22} size={10} className={soft}>kW</En>
      <He x={194} y={236} className={soft}>שעות הלילה, ממוצע של 22 לילות</He>
    </Drawing>
  );
}

/** The fresh-air unit's sequence of operation of the lesson, as states and transitions. */
export function AhuStates() {
  return (
    <Drawing title="תיאור הפעולה כמפת מצבים" width={W} height={304} label="ארבעה מצבים של יחידת האוויר הצח. מכבויה, לפי לוח הזמנים, עוברים לפתיחת מדף. אחרי חיווי מדף פתוח עוברים לעובדת. אם אין זרימה 60 שניות עוברים לתקלה. מתקלה חוזרים לכבויה רק באיפוס של מפעיל. מכל מצב, פקודה מרכזת הגילוי מעבירה לעצירת אש." note="לפי תיאור הפעולה של הדוגמה בשיעור.">
      <Box x={228} y={14} w={114} h={38}><He x={285} y={38} bold size={12}>כבויה</He></Box>
      <Box x={18} y={14} w={114} h={38}><He x={75} y={38} bold size={12}>פתיחת מדף</He></Box>
      <Box x={18} y={124} w={114} h={38}><He x={75} y={148} bold size={12}>עובדת</He></Box>
      <Box x={228} y={124} w={114} h={38}><He x={285} y={148} bold size={12}>תקלה</He></Box>
      <Path d="M228 33 H140" className={blue} /><Head x={132} y={33} to="left" className={blueInk} />
      <He x={180} y={24} className={blueInk}>לוח זמנים</He>
      <Path d="M75 52 V116" className={blue} /><Head x={75} y={124} to="down" className={blueInk} />
      <He x={84} y={92} anchor="end" className={blueInk}>חיווי: פתוח</He>
      <Path d="M132 143 H220" className={red} /><Head x={228} y={143} to="right" className={redInk} />
      <He x={180} y={134} className={redInk}>אין זרימה</He><En x={180} y={158} className={redInk}>60 s</En>
      <Path d="M285 124 V60" className={green} /><Head x={285} y={52} to="up" className={greenInk} />
      <He x={276} y={92} anchor="start" className={greenInk}>איפוס של מפעיל</He>
      <rect x="8" y="4" width="344" height="168" rx="8" className={`fill-none ${line}`} strokeDasharray="3 4" />
      <Path d="M180 172 V204" className={red} width={3} /><Head x={180} y={212} to="down" className={redInk} />
      <He x={190} y={194} anchor="end" className={redInk}>מכל מצב: פקודה מהגילוי</He>
      <Box x={100} y={212} w={160} h={38}><He x={180} y={236} bold size={12} className={redInk}>עצירת אש</He></Box>
      <He x={180} y={272} className={soft}>הפקודה מגיעה ישירות מרכזת הגילוי</He>
      <He x={180} y={290} className={soft}>היא לא עוברת דרך שרת הבקרה</He>
    </Drawing>
  );
}

/** Who sits on which side of the remote-access boundary of the BMS. */
export function RemoteBoundary() {
  return (
    <Drawing title="הגבול של הגישה מרחוק" width={W} height={318} label="למעלה, מחוץ לבניין: טכנאי של ספק. הוא עובר בשער אחד, שבו משתמש אישי, אישור שלכם, זמן קצוב ורישום. מאחורי השער רשת הבקרה, ובה שרת הבקרה והבקרים. רשת המשרד נפרדת. רכזת הגילוי נמצאת מחוץ לגבול, ורק מעבירה מצב במגעים יבשים. קו ישיר מהאינטרנט אל בקר מסומן כפסול.">
      <He x={350} y={18} anchor="start" bold>מחוץ לבניין</He>
      <Box x={214} y={28} w={120} h={34}><He x={274} y={49}>טכנאי של הספק</He></Box>
      <Path d="M274 62 V84" className={blue} /><Head x={274} y={92} to="down" className={blueInk} />
      <Box x={150} y={92} w={192} h={48}><He x={246} y={111} bold>שער אחד</He><He x={246} y={129} size={10}>משתמש אישי, אישור, זמן קצוב, רישום</He></Box>
      <Path d="M80 30 V178" className={red} dash="5 4" /><path d="M70 82 l20 20 M90 82 l-20 20" className={red} strokeWidth="3" />
      <He x={80} y={20} className={redInk}>חיבור ישיר לבקר</He>
      <rect x="12" y="156" width="336" height="86" rx="8" className={`fill-none ${green}`} strokeWidth="2" strokeDasharray="6 4" />
      <He x={180} y={172} bold className={greenInk}>רשת הבקרה</He>
      <Path d="M274 140 V178" className={blue} /><Head x={274} y={186} to="down" className={blueInk} />
      <Box x={214} y={186} w={120} h={42}><He x={274} y={211}>שרת הבקרה</He></Box>
      <Box x={26} y={186} w={120} h={42}><He x={86} y={211}>בקרים בקומות</He></Box>
      <Path d="M214 207 H146" className={blue} />
      <Box x={214} y={264} w={120} h={42}><He x={274} y={289}>רכזת גילוי</He></Box>
      <Path d="M274 264 V236" className={green} dash="4 3" /><Head x={274} y={228} to="up" className={greenInk} />
      <He x={264} y={257} anchor="start" size={10} className={greenInk}>מצב בלבד</He>
      <Box x={26} y={264} w={120} h={42}><He x={86} y={284}>רשת המשרד</He><He x={86} y={299} size={10} className={soft}>רשת נפרדת</He></Box>
    </Drawing>
  );
}

/** From finished work to the completion certificate and to the permanent connections. */
export function CompletionGates() {
  const gate = (y: number, t: string, s: string, cls = line) => (
    <g>
      <rect x="110" y={y} width="240" height="44" rx="6" className={`${panel} ${cls}`} strokeWidth="1.8" />
      <He x={230} y={y + 18} bold size={12}>{t}</He>
      <He x={230} y={y + 35} size={10}>{s}</He>
    </g>
  );
  const down = (y: number) => <g><Path d={`M230 ${y} V${y + 14}`} className={blue} /><Head x={230} y={y + 22} to="down" className={blueInk} /></g>;
  const side = (y: number, a: string, b: string) => <g><He x={100} y={y + 18} anchor="start" size={10} className={soft}>{a}</He><He x={100} y={y + 33} size={10} anchor="start" className={soft}>{b}</He></g>;
  return (
    <Drawing title="השערים בדרך לחיבור הקבוע" width={W} height={366} label="חמישה שלבים מלמעלה למטה. סיום הבנייה לפי ההיתר. איסוף האישורים והתוכניות. בקשה לתעודת גמר, שמגיש האחראי לביקורת על הביצוע. תעודת גמר, שנותנת רשות הרישוי, והיא גם האישור לפי סעיף 157א לחוק. בסוף אספקה קבועה של חשמל ומים, אחרי שגם חברת החשמל וספק המים קיבלו את הבדיקות שלהם." note="מקורות: תקנות רישוי בנייה, תקנות 95 עד 98, וחוק התכנון והבנייה, סעיף 157א.">
      {gate(8, "סיום הבנייה לפי ההיתר", "כולל מערכות הבניין")}{side(8, "הקבלנים", "")}{down(52)}
      {gate(76, "איסוף אישורים ותוכניות עדות", "כאן נמצא רוב העבודה שלנו")}{side(76, "כל בעלי", "התפקידים")}{down(120)}
      {gate(144, "בקשה לתעודת גמר", "תקנה 95")}{side(144, "האחראי לביקורת", "על הביצוע")}{down(188)}
      {gate(212, "תעודת גמר", "משמשת גם אישור לפי סעיף 157א", green)}{side(212, "רשות", "הרישוי")}{down(256)}
      {gate(280, "אספקה קבועה", "חשמל, מים וטלפון")}{side(280, "ספקי", "התשתיות")}
      <He x={180} y={346} className={soft}>חיבור זמני לצורך העבודות הוא מסלול אחר</He>
    </Drawing>
  );
}

/** Plan of the water shaft on floor 6: where the as-made sheet puts the valve, and where it is. */
export function ValveSides() {
  const shaft = (x: number, title: string, right: boolean, cls: string, ink: string) => (
    <g>
      <He x={x + 75} y={18} bold className={ink}>{title}</He>
      <rect x={x + 40} y={56} width="70" height="80" className={`${panel} ${line}`} strokeWidth="3" />
      <En x={x + 75} y={48} size={11}>SH-W</En>
      <circle cx={x + 75} cy="96" r="9" className={`fill-none ${blue}`} strokeWidth="3" />
      <rect x={right ? x + 107 : x + 37} y="82" width="6" height="28" className="fill-white dark:fill-slate-900" />
      <Path d={right ? `M${x + 84} 96 H${x + 146}` : `M${x + 66} 96 H${x + 4}`} className={blue} width={3} />
      <path d={right ? `M${x + 118} 88 v16 l16 -16 v16 z` : `M${x + 16} 88 v16 l16 -16 v16 z`} className={`fill-amber-300 ${cls}`} strokeWidth="2" />
      <Path d={right ? `M${x + 110} 82 l18 -14` : `M${x + 40} 82 l-18 -14`} className={line} />
    </g>
  );
  return (
    <Drawing title="ברז מים מקוררים, קומה 6" width={W} height={196} label="שתי תוכניות של פיר המים SH-W בקומה 6. בתוכנית העדות הברז הקומתי של המים המקוררים ודלת הביקורת מצוירים מצד ימין של הפיר. באתר הברז והדלת נמצאים מצד שמאל של הפיר." note="ממצא F-09 בתיק הפיקוח, נתוני הדוגמה.">
      {shaft(192, "בתוכנית העדות", true, red, redInk)}
      {shaft(14, "באתר", false, green, greenInk)}
      <line x1="180" x2="180" y1="26" y2="150" className={grid} strokeWidth="2" />
      <He x={180} y={184} className={soft}>מצב הברז נראה תקין בשני המקרים. המקום לא</He>
    </Drawing>
  );
}

/** Periods of a sold dwelling under the Sale (Apartments) Law, against periods written in two real works contracts. */
export function WarrantyBars() {
  const x = (yr: number) => 236 - yr * 22;
  const bar = (y: number, name: string, a: number, b: number) => (
    <g key={name}>
      <He x={350} y={y + 12} anchor="start" size={11}>{name}</He>
      <rect x={x(a)} y={y} width={a * 22 - 1} height="16" className="fill-brand-600 dark:fill-brand-400" />
      <text x={x(a / 2)} y={y + 12} textAnchor="middle" fontSize="11" fontWeight="700" className="fill-white dark:fill-slate-900">{a}</text>
      {b > 0 && <g><rect x={x(a + b)} y={y} width={b * 22 - 2} height="16" className="fill-amber-300 dark:fill-amber-300" /><text x={x(a + b / 2)} y={y + 12} textAnchor="middle" fontSize="11" fontWeight="700" className="fill-slate-900">{b}</text></g>}
    </g>
  );
  return (
    <Drawing title="שנים מהיום הקובע" width={W} height={332} label="דירה שנמכרה, לפי חוק המכר דירות: צנרת, 4 שנות בדק ועוד 3 שנות אחריות. מכונות ודוודים, 3 ועוד 3. מסגרות ונגרות, 2 ועוד 3. כל אי התאמה אחרת, שנה ועוד 3. חוזה ביצוע, לפי שני מכרזים לדוגמה: מיזוג שנתיים, מעליות שנה, איטום 5 שנים במכרז אחד ו-10 שנים במכרז אחר. לחוזים מצוינת כאן תקופת הבדק בלבד." note="הדירה: חוק המכר (דירות), סעיף 4 והתוספת. החוזים: מכרז 6/23 של משרד הבריאות ומכרז 19/2018 של רשות הכבאות. בחוזה שלכם המספרים יכולים להיות אחרים.">
      <He x={350} y={16} anchor="start" bold size={12}>דירה שנמכרה, לפי החוק</He>
      {bar(26, "צנרת וביוב", 4, 3)}
      {bar(48, "מכונות ודוודים", 3, 3)}
      {bar(70, "מסגרות ונגרות", 2, 3)}
      {bar(92, "כל ליקוי אחר", 1, 3)}
      <He x={350} y={136} anchor="start" bold size={12}>חוזה ביצוע, שני מכרזים</He>
      {bar(146, "מיזוג, 6/23", 2, 0)}
      {bar(168, "מעליות, 6/23", 1, 0)}
      {bar(190, "איטום, 6/23", 5, 0)}
      {bar(212, "כללי, 19/2018", 1, 0)}
      {bar(234, "איטום, 19/2018", 10, 0)}
      <Path d="M236 22 V112 M236 142 V256" width={2} />
      <Path d="M16 256 H236" width={1.5} />
      {[0, 2, 4, 6, 8, 10].map((n) => <g key={n}><Path d={`M${x(n)} 256 v5`} width={1.5} /><En x={x(n)} y={273} size={10} className={soft}>{n}</En></g>)}
      <He x={350} y={273} anchor="start" size={10} className={soft}>היום הקובע, ואז שנים</He>
      <rect x="330" y="294" width="16" height="12" className="fill-brand-600 dark:fill-brand-400" /><He x={324} y={304} anchor="start">תקופת בדק</He>
      <rect x="216" y="294" width="16" height="12" className="fill-amber-300" /><He x={210} y={304} anchor="start">תקופת אחריות, בדירה שנמכרה</He>
    </Drawing>
  );
}
