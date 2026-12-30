import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the modules "role" and "documents". Time runs from right to left, as the text does. */

/** Who is hired by whom, and who reports to an outside body. */
export function AnswerMap() {
  return (
    <Drawing title="מי קשור למי" width={W} height={316} label="למעלה בעל ההיתר, היזם. ממנו יוצאים קווי חוזה אל הקבלן הראשי, אל מנהל הפרויקט והמפקח ואל המתכננים. מתחת לקבלן הראשי קבלני המערכות. בחלק התחתון שלושה תפקידים שהתקנות קובעות: אחראי לביקורת על הביצוע שמדווח לרשות הרישוי, אחראי לתיאום שמודיע למכון הבקרה, ובקר בטיחות שמוסר דוח בכתב." note="קו רציף: חוזה או מינוי. קו מקווקו: דיווח שהתקנות דורשות. בפרויקט שלכם ייתכנו קשרים אחרים.">
      <Box x={105} y={8} w={150} h={34}><He x={180} y={30} bold size={12}>בעל ההיתר (היזם)</He></Box>
      <Path d="M180 42 V76 M298 76 V60 H62 V76" className={blue} />
      <Box x={246} y={76} w={104} h={40}><He x={298} y={100} bold>קבלן ראשי</He></Box>
      <Box x={125} y={76} w={110} h={40}><He x={180} y={92} bold>מנהל הפרויקט</He><He x={180} y={108} bold>והמפקח</He></Box>
      <Box x={10} y={76} w={104} h={40}><He x={62} y={92} bold>המתכננים</He><He x={62} y={108} className={soft}>פיקוח עליון</He></Box>
      <Path d="M298 116 V138" className={blue} />
      <Box x={246} y={138} w={104} h={30}><He x={298} y={157}>קבלני המערכות</He></Box>
      <He x={230} y={157} anchor="start" className={soft}>המפקח לא מעסיק אף אחד מהם</He>
      <line x1="10" x2="350" y1="184" y2="184" className={grid} />
      <He x={350} y={204} anchor="start" bold>תפקידים שהתקנות קובעות, וממנה בעל ההיתר</He>
      <Box x={246} y={214} w={104} h={40}><He x={298} y={230}>אחראי לביקורת</He><He x={298} y={246}>על הביצוע</He></Box>
      <Box x={125} y={214} w={110} h={40}><He x={180} y={230}>אחראי לתיאום</He><He x={180} y={246}>עם מכון הבקרה</He></Box>
      <Box x={10} y={214} w={104} h={40}><He x={62} y={238}>בקר בטיחות</He></Box>
      <Path d="M298 254 V280" className={red} dash="4 3" /><Head x={298} y={288} to="down" className={redInk} />
      <Path d="M180 254 V280" className={red} dash="4 3" /><Head x={180} y={288} to="down" className={redInk} />
      <Path d="M62 254 V280" className={red} dash="4 3" /><Head x={62} y={288} to="down" className={redInk} />
      <He x={298} y={306} bold className={redInk}>רשות הרישוי</He>
      <He x={180} y={306} bold className={redInk}>מכון הבקרה</He>
      <He x={62} y={306} bold className={redInk}>דוח בכתב</He>
    </Drawing>
  );
}

/** Who is on the site in each stage of the works. */
export function ThreeWatches() {
  const row = (y: number, a: string, b?: string) => (
    <g>
      <He x={352} y={b ? y - 3 : y + 4} anchor="start" bold>{a}</He>
      {b && <He x={352} y={y + 11} anchor="start" className={soft}>{b}</He>}
      <line x1="16" x2="246" y1={y} y2={y} className={grid} />
    </g>
  );
  return (
    <Drawing title="מי נמצא באתר, ומתי" width={W} height={232} label="ציר זמן מימין לשמאל: יסודות, שלד, מערכות וגמרים. המפקח באתר נוכח לאורך כל הציר. מבקרי הפיקוח העליון באים במועדים לא קבועים. האחראי לביקורת בא לפחות בארבע נקודות: קווי הבניין, גמר יסודות, גמר שלד וגמר הבנייה. בין גמר השלד לגמר הבנייה אין לו נקודת חובה." note="המיקום של נקודות הפיקוח העליון הוא להמחשה: התקנות לא קובעות להן מספר. אורכי השלבים אינם לפי קנה מידה.">
      <rect x="18" y="34" width="112" height="152" className="fill-amber-100 dark:fill-amber-950" />
      <He x={228} y={24} className={soft}>יסודות</He><He x={168} y={24} className={soft}>שלד</He><He x={74} y={24} bold>מערכות וגמרים</He>
      {[246, 208, 130, 18].map((x) => <Path key={x} d={`M${x} 34 V186`} width={1} dash="3 3" />)}
      {row(62, "מפקח באתר", "לפי החוזה")}
      <rect x="18" y="55" width="228" height="14" rx="4" className="fill-brand-700" />
      {row(110, "פיקוח עליון", "המתכננים")}
      {[236, 214, 186, 152, 118, 96, 68, 40, 26].map((x) => <circle key={x} cx={x} cy="110" r="6" className="fill-emerald-600" />)}
      {row(158, "אחראי", "לביקורת")}
      {[246, 208, 130, 18].map((x) => <rect key={x} x={x - 6} y="152" width="12" height="12" className="fill-rose-600" transform={`rotate(45 ${x} 158)`} />)}
      <He x={74} y={206} bold className={redInk}>אין כאן נקודת חובה</He>
      <He x={74} y={221} className={redInk}>של האחראי לביקורת</He>
      <He x={246} y={206} anchor="start" className={soft}>התחלה</He>
    </Drawing>
  );
}

/** Guarding of a floor opening, and the edge of a flat roof. */
export function EdgeSafety() {
  return (
    <Drawing title="פתח ברצפה וקצה של גג" width={W} height={322} label="למעלה: חתך בפיר פתוח ברצפה, ומשני צדיו מעקה עם אזן יד עליון, אזן תיכון ולוח רגל. למטה: גג שטוח בלי מעקה. קו סימון עובר במרחק של יותר משני מטרים מהשפה, והעבודה נעשית רק מצדו הפנימי." note="תקנות הבטיחות בעבודה (עבודות בניה), תקנה 79, ותקנות העבודה בגובה, תקנה 15(2). הציור לא מראה מידות של המעקה.">
      <He x={350} y={18} anchor="start" bold size={12}>1. פיר פתוח</He>
      <rect x="10" y="112" width="110" height="16" className="fill-stone-400 dark:fill-stone-600" /><rect x="210" y="112" width="140" height="16" className="fill-stone-400 dark:fill-stone-600" />
      <Path d="M120 128 V152 M210 128 V152" />
      {[108, 222].map((x) => (
        <g key={x}><Path d={`M${x} 112 V48`} width={4} /><circle cx={x} cy="50" r="4" className="fill-emerald-600" /><circle cx={x} cy="78" r="4" className="fill-emerald-600" /><rect x={x - 3} y="98" width="6" height="14" className="fill-amber-500" /></g>
      ))}
      <Path d="M108 50 H222 M108 78 H222" className={green} width={2} dash="6 3" />
      <He x={350} y={54} anchor="start">אזן יד</He><Path d="M306 50 H230" width={1} />
      <He x={350} y={82} anchor="start">אזן תיכון</He><Path d="M298 78 H230" width={1} />
      <He x={350} y={106} anchor="start">לוח רגל</He><Path d="M302 104 H230" width={1} />
      <He x={165} y={148} className={redInk} bold>נפילה</He><Path d="M165 92 V128" className={red} /><Head x={165} y={134} to="down" className={redInk} />
      <line x1="10" x2="350" y1="168" y2="168" className={grid} />
      <He x={350} y={190} anchor="start" bold size={12}>2. גג שטוח בלי מעקה</He>
      <rect x="110" y="258" width="240" height="16" className="fill-stone-400 dark:fill-stone-600" /><Path d="M110 274 V314" />
      <Path d="M196 258 V212" className={red} width={3} />
      <He x={204} y={222} anchor="end" className={redInk} bold>קו סימון</He>
      <Path d="M114 240 H190" /><Head x={112} y={240} to="left" /><Head x={194} y={240} to="right" />
      <En x={150} y={232} size={12}>&gt; 2 m</En>
      <He x={276} y={250} className={greenInk} bold>כאן עובדים</He>
      <He x={98} y={262} anchor="start" className={redInk}>השפה</He>
      <He x={230} y={296} className={soft}>בצד השפה נדרש אמצעי הגנה אחר</He>
    </Drawing>
  );
}

/** Section of the companion building: levels, shafts and main equipment. */
export function CompanionSection() {
  const y = (m: number) => 292 - m * 7.6;
  const floors = Array.from({ length: 8 }, (_, i) => 4.5 + i * 3.6);
  const shafts = ["SH-E", "SH-C", "SH-W", "SH-A", "SH-P"];
  const roof = y(33.3);
  return (
    <Drawing title="חתך בבניין הליווי" width={W} height={366} label="חתך: שתי קומות חניון מתחת לכניסה, קומת מסחר בגובה 4.5 מטר, שמונה קומות משרדים וגג טכני. רצפת קומה 8 בגובה 29.7 מטר. חמישה פירים עוברים בגרעין: חשמל, תקשורת, מים וביוב, אוויר, ודחיסת אוויר. על הגג צ׳ילרים, יחידת אוויר צח ומפוחים. בקומת חניון P1 הלוחות, הגנרטור, המשאבות ומפוחי החניון." note="נתוני הדוגמה. סידור הפירים בציור הוא להמחשה, ולא תוכנית.">
      {[["CH-1", 76, 38], ["CH-2", 117, 38], ["AHU-R1", 158, 48], ["SPF-1/2", 209, 52], ["FSF-1", 264, 40]].map(([t, x, w]) => (
        <g key={t}><rect x={Number(x)} y={roof - 26} width={Number(w)} height="24" rx="3" className={`${panel} ${line}`} /><En x={Number(x) + Number(w) / 2} y={roof - 10} size={10}>{t}</En></g>
      ))}
      <He x={354} y={roof - 10} anchor="start" className={soft}>גג</He>
      <rect x="74" y={roof} width="240" height={y(0) - roof} className={`${panel} ${line}`} strokeWidth="2" />
      {floors.map((f, i) => (
        <g key={f}><Path d={`M74 ${y(f)} H314`} width={1.2} /><En x={89} y={y(f) - 9}>{i + 1}</En></g>
      ))}
      <He x={89} y={y(0) - 13}>קרקע</He>
      {shafts.map((s, i) => (
        <g key={s}>
          <rect x={105 + i * 41.5} y={roof + 2} width="39.5" height={y(-3) - roof - 4} className={`fill-white dark:fill-slate-900 ${[red, line, blue, green, green][i]}`} strokeWidth="1.5" />
          <En x={124.75 + i * 41.5} y={roof + 110} size={10}>{s}</En>
          <He x={124.75 + i * 41.5} y={roof + 124} size={10} className={soft}>{["חשמל", "תקשורת", "מים", "אוויר", "דחיסה"][i]}</He>
        </g>
      ))}
      <rect x="10" y={y(0)} width="340" height={y(-6) - y(0)} className={`fill-none ${line}`} strokeWidth="2" />
      <Path d={`M10 ${y(-3)} H350`} width={1.2} />
      <rect x="12" y={y(0) + 2} width="336" height={y(-3) - y(0) - 3} className="fill-white dark:fill-slate-900" />
      <En x={180} y={y(-3) - 7} size={10}>P1: MDB GEN ATS EMDB BP-1/2 FP-1 PF-1/2</En>
      <En x={344} y={y(-6) - 7} size={10} anchor="end">P2</En><He x={180} y={y(-6) - 7}>חניון</He>
      <He x={354} y={y(18)} anchor="start" className={soft}>8 קומות</He><He x={354} y={y(18) + 14} anchor="start" className={soft}>משרדים</He>
      <He x={354} y={y(0) - 13} anchor="start" className={soft}>מסחר</He>
      {[29.7, 4.5, 0].map((m) => <g key={m}><Path d={`M62 ${y(m)} H74`} className={red} /><En x={58} y={y(m) + (m === 0 ? -3 : 4)} anchor="end" size={10} className={redInk}>{m === 0 ? "0" : `+${m} m`}</En></g>)}
      <En x={12} y={y(-6) + 14} anchor="start" size={10} className={redInk}>-6 m</En>
    </Drawing>
  );
}

/** One fan-coil unit of floor 5, as each of four sheets shows it. */
export function OneUnitFourSheets() {
  const sheet = (x: number, y: number, n: number, title: string) => (
    <g>
      <rect x={x} y={y} width="168" height="134" rx="4" className={`fill-white dark:fill-slate-900 ${line}`} strokeWidth="1.5" />
      <He x={x + 141} y={y + 19} anchor="start" bold size={12}>{title}</He><Pin x={x + 156} y={y + 14} n={n} />
      <rect x={x + 58} y={y + 56} width="44" height="26" rx="3" className="fill-amber-200 stroke-amber-800" strokeWidth="1.5" />
      <En x={x + 80} y={y + 73} size={10} className="fill-slate-900">FCU</En>
    </g>
  );
  return (
    <Drawing title="אותה יחידה בארבעה גיליונות" width={W} height={296} label="ארבעה גיליונות של אותו מקום בקומה 5, ובכל אחד אותה יחידת FCU. גיליון המיזוג מראה מים מקוררים ב-7 וב-12 מעלות ותעלה למפזר. גיליון החשמל מראה קו הזנה מלוח DB-05. גיליון התברואה מראה ניקוז עיבוי אל הפיר SH-W. גיליון בטיחות האש מראה גלאי, מדף אש בקיר הפיר ופקודה מהרכזת FACP." note="ציור סכמטי, לא תוכנית. DB-05 הוא לוח קומה 5 בבניין הליווי.">
      {sheet(186, 6, 1, "מיזוג")}
      <Path d="M288 68 H336" className={green} width={5} /><rect x="328" y="60" width="16" height="16" className={`fill-none ${green}`} strokeWidth="2" /><He x={328} y={96} className={greenInk}>מפזר</He>
      <Path d="M194 66 H244 M194 74 H244" className={blue} width={2} /><En x={192} y={58} size={10} anchor="start" className={blueInk}>7 °C</En><En x={192} y={90} size={10} anchor="start" className={blueInk}>12 °C</En>
      <He x={270} y={128} className={soft}>איפה היחידה, וכמה אוויר</He>
      {sheet(6, 6, 2, "חשמל")}
      <Path d="M64 68 H34 V84" className={red} width={2} /><rect x="12" y="84" width="44" height="22" className={`fill-none ${red}`} strokeWidth="2" /><En x={34} y={99} size={10} className={redInk}>DB-05</En>
      <He x={90} y={128} className={soft}>מאיפה ההזנה, ואיזו הגנה</He>
      {sheet(186, 156, 3, "תברואה")}
      <Path d="M288 226 L330 232 V244" className={blue} width={2.5} dash="6 3" /><En x={326} y={258} size={10} className={blueInk}>SH-W</En><He x={318} y={216} className={blueInk}>עיבוי</He>
      <He x={270} y={278} className={soft}>לאן המים יורדים, ובאיזה שיפוע</He>
      {sheet(6, 156, 4, "בטיחות אש")}
      <circle cx="136" cy="206" r="7" className={`fill-none ${red}`} strokeWidth="2" /><He x={136} y={228} className={redInk}>גלאי</He>
      <Path d="M28 196 V209 M28 227 V240" width={5} /><Path d="M12 218 H64" className={green} width={4} /><Path d="M22 210 L34 226" className={red} width={3} /><He x={34} y={254} className={redInk}>מדף אש</He>
      <Path d="M76 212 V196" className={red} /><En x={76} y={191} size={10} className={redInk}>FACP</En>
      <He x={90} y={278} className={soft}>מה עוצר, מה נסגר, ומי מפקד</He>
    </Drawing>
  );
}

/** Notice to the control institute and the time the work must stay visible. */
export function VisitWindow() {
  return (
    <Drawing title="חלון הביקור" width={W} height={128} label="ציר זמן מימין לשמאל. חמישה ימים לפחות לפני שהעבודה מגיעה לשלב הבקרה נמסרת הודעה למכון. העבודה נשארת גלויה עד לביקור הבקר, או עד סוף יום העבודה שנקבע לביקור, לפי המוקדם. רק אחר כך מכסים." note="תקנות מכון בקרה, תקנות 56(1) ו-57.">
      <g transform="translate(0 -28)">
      <Path d="M20 96 H340" /><Head x={14} y={96} to="left" />
      <rect x="92" y="88" width="116" height="16" className="fill-amber-400" />
      {[330, 208, 120, 92].map((x) => <Path key={x} d={`M${x} 78 V114`} width={2} />)}
      <He x={346} y={50} anchor="start" bold>הודעה</He><He x={346} y={66} anchor="start">למכון</He>
      <He x={214} y={50} bold>העבודה מגיעה</He><He x={214} y={66} bold>לשלב הבקרה</He>
      <He x={110} y={50} bold>יום הביקור</He><He x={110} y={66} className={soft}>או עד סוף היום</He>
      <He x={150} y={132} bold>העבודה גלויה</He>
      <Path d="M214 128 H324" className={blue} /><Head x={210} y={128} to="left" className={blueInk} /><Head x={328} y={128} to="right" className={blueInk} />
      <He x={269} y={148} className={blueInk} bold>חמישה ימים לפחות</He>
      <He x={48} y={82} bold className={greenInk}>מכסים</He>
      </g>
    </Drawing>
  );
}

/** Hold points of the companion building along its schedule. */
export function HoldPointsLine() {
  const x = (w: number) => 206 - (w - 18) * 7.6;
  const rows: [string, number][] = [["תקרות, קומות 1 עד 4", 20], ["תקרות, קומות 5 עד 8", 24], ["חשמל קבוע", 30], ["הפעלת המיזוג", 32], ["בדיקות מערכות אש", 36], ["בדיקת אינטגרציה", 38], ["בקשה לתעודת גמר", 40]];
  return (
    <Drawing title="נקודות העצירה על לוח הזמנים" width={W} height={258} label="שבע נקודות עצירה בבניין הליווי, מימין לשמאל לפי שבועות: סגירת תקרות בקומות 1 עד 4 בשבוע 20, תקרות 5 עד 8 בשבוע 24, חשמל קבוע בשבוע 30, הפעלת המיזוג בשבוע 32, בדיקות מערכות אש בשבוע 36, בדיקת אינטגרציה בשבוע 38, ובקשה לתעודת גמר בשבוע 40." note="המועדים הם נתוני הדוגמה. בחירת נקודות העצירה היא החלטה שלנו.">
      {rows.map(([t, w], i) => {
        const y = 24 + i * 29;
        return (
          <g key={t}>
            <He x={352} y={y + 4} anchor="start">{t}</He>
            {w < 38 && <line x1="14" x2={x(w) - 34} y1={y} y2={y} className={grid} />}
            <Path d={`M222 ${y} H${x(w) + 10}`} className={blue} width={3} />
            <rect x={x(w) - 6} y={y - 6} width="12" height="12" className="fill-rose-600" transform={`rotate(45 ${x(w)} ${y})`} />
            {w === 40 ? <En x={x(w)} y={y + 22} className={redInk} size={12}>{w}</En> : <En x={x(w) - 12} y={y + 4} anchor="end" className={redInk} size={12}>{w}</En>}
          </g>
        );
      })}
      <He x={352} y={244} anchor="start" className={soft}>המעוין: עוצרים עד לאישור בכתב. המספר: שבוע</He>
    </Drawing>
  );
}

/** How the approvals of the companion building depend on one another. */
export function ApprovalsPath() {
  const systems = ["גילוי", "כריזה", "מתזים", "עשן", "גנרטור"];
  return (
    <Drawing title="הדרך מאישור של מערכת אחת עד תעודת הגמר" width={W} height={348} label="למעלה חמישה אישורים נפרדים בשבוע 36: גילוי, כריזה, מתזים, שליטה בעשן וגנרטור. כולם נכנסים לבדיקת האינטגרציה בשבוע 38. משם לאישור רשות הכבאות, שמקבל גם את אישור האדריכל ויועץ הבטיחות. אחר כך הבקשה לתעודת גמר בשבוע 40, שאליה מצטרפים גם חוות הדעת של מכון הבקרה ותוכניות העדות. בסוף תעודת הגמר, ורק אחריה כניסת השוכר בשבוע 42." note="דוגמה מקוצרת לבניין הליווי. לכל בניין רשימה משלו.">
      <He x={350} y={16} anchor="start" bold>קודם כל מערכת לבדה</He><He x={48} y={16} className={redInk} bold>שבוע 36</He>
      {systems.map((s, i) => <g key={s}><Box x={284 - i * 68.5} y={24} w={66} h={30}><He x={317 - i * 68.5} y={43}>{s}</He></Box><Path d={`M${317 - i * 68.5} 54 V70`} width={1.5} /></g>)}
      <Path d="M43 70 H317 M180 70 V84" width={1.5} /><Head x={180} y={92} to="down" />
      <Box x={100} y={92} w={160} h={32}><He x={180} y={112} bold>בדיקת אינטגרציה</He></Box><He x={48} y={112} className={redInk} bold>שבוע 38</He>
      <Path d="M180 124 V144" width={1.5} /><Head x={180} y={152} to="down" />
      <Box x={100} y={152} w={160} h={32}><He x={180} y={172} bold>אישור רשות הכבאות</He></Box>
      <He x={352} y={164} anchor="start" className={blueInk}>אדריכל,</He><He x={352} y={178} anchor="start" className={blueInk}>יועץ בטיחות</He><Path d="M288 168 H270" className={blue} width={1.5} /><Head x={262} y={168} to="left" className={blueInk} />
      <Path d="M180 184 V204" width={1.5} /><Head x={180} y={212} to="down" />
      <Box x={100} y={212} w={160} h={32}><He x={180} y={232} bold>בקשה לתעודת גמר</He></Box><He x={48} y={232} className={redInk} bold>שבוע 40</He>
      <He x={352} y={224} anchor="start" className={blueInk}>מכון בקרה,</He><He x={352} y={238} anchor="start" className={blueInk}>תוכניות עדות</He><Path d="M284 228 H270" className={blue} width={1.5} /><Head x={262} y={228} to="left" className={blueInk} />
      <Path d="M180 244 V264" width={1.5} /><Head x={180} y={272} to="down" />
      <Box x={100} y={272} w={160} h={32}><He x={180} y={292} bold className={greenInk}>תעודת גמר</He></Box>
      <Path d="M180 304 V320" width={1.5} /><Head x={180} y={328} to="down" />
      <He x={180} y={342} bold>כניסת השוכר</He><He x={48} y={342} className={redInk} bold>שבוע 42</He>
    </Drawing>
  );
}

/** Three kinds of sentence about the same puddle. */
export function FindingSteps() {
  const step = (y: number, n: number, title: string, a: string, b: string, how: string) => (
    <g>
      <Box x={10} y={y} w={340} h={72}>
        <Pin x={332} y={y + 18} n={n} />
        <He x={316} y={y + 22} anchor="start" bold size={12}>{title}</He>
        <He x={20} y={y + 22} anchor="end" className={soft}>{how}</He>
        <He x={340} y={y + 44} anchor="start">{a}</He>
        <He x={340} y={y + 60} anchor="start">{b}</He>
      </Box>
    </g>
  );
  return (
    <Drawing title="שלוש קומות של משפט אחד" width={W} height={276} label="ממצא: שלולית מתחת למשאבה, והמים מטפטפים מאזור האטם. פרשנות: הטפטוף מתאים לאטם פגום, אבל גם לעיבוי. מסקנה: האטם דולף, אחרי שהמשאבה יובשה, נעטפה בנייר, והנייר נרטב רק סביב האטם." note="דוגמה מאתר אחר, לא מבניין הליווי.">
      {step(6, 1, "ממצא", "שלולית מתחת למשאבה. טיפה כל כמה שניות", "מאזור האטם. צולם בשעה 09:40.", "מה כל אחד היה רואה")}
      <Head x={180} y={90} to="down" />
      {step(96, 2, "פרשנות", "מתאים לאטם פגום. מתאים גם לעיבוי", "על גוף קר, או לטפטוף מצינור שמעל.", "מה זה יכול להיות")}
      <Head x={180} y={180} to="down" />
      {step(186, 3, "מסקנה", "האטם דולף: אחרי ייבוש ועטיפה בנייר", "נרטב הנייר רק סביב האטם.", "מה הבדיקה הוכיחה")}
    </Drawing>
  );
}
