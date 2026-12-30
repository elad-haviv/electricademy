import { Drawing, En, He } from "../final-project/Diagrams";
import { blue, blueInk, Box, green, greenInk, grid, Head, line, panel, Path, Pin, red, redInk, soft, W } from "../airfield/base";

/** Drawings of the coordination and electrical modules of the MEP supervision track. */

const concrete = "fill-slate-300 dark:fill-slate-700";
const paper = "fill-white dark:fill-slate-900";
const cable = "fill-slate-800 stroke-slate-400";

/** Who passes where above a corridor ceiling, cut across the corridor. */
export function CeilingCrossSection() {
  const tray = (x: number, n: number) => (
    <g>
      <Path d={`M${x} 62 V76 H${x + 66} V62`} width={2.5} />
      {Array.from({ length: n }, (_, i) => <circle key={i} cx={x + 9 + i * 12} cy="70" r="4.5" className={cable} strokeWidth="1" />)}
    </g>
  );
  return (
    <Drawing title="חתך לרוחב המסדרון" width={W} height={256} label="חתך לרוחב חלל התקרה. בראש החלל, צמוד לרצפת הבטון, תעלת אוויר גדולה ולידה שני מגשים נפרדים, אחד לכבלי כוח ואחד לתקשורת. מתחתם צינורות מים מקוררים, צינור ניקוז עיבוי וצינור מתזים שיורד אל התקרה. מעל פתח השירות שבתקרה נשאר מרחב פנוי עד המגוף." note="סידור לדוגמה. בבניין אמיתי הסדר נקבע בתוכנית התיאום.">
      <rect x="10" y="8" width="340" height="24" className={concrete} />
      <He x={180} y={24} bold>רצפת הקומה שמעל</He>
      <rect x="22" y="42" width="124" height="54" rx="3" className={`${panel} ${blue}`} strokeWidth="2.5" />
      <He x={84} y={73} bold className={blueInk}>תעלת אוויר</He>
      {tray(174, 5)}
      {tray(270, 4)}
      <He x={207} y={54}>כבלי כוח</He>
      <He x={303} y={54}>תקשורת</He>
      <circle cx="56" cy="136" r="7" className={`${paper} ${green}`} strokeWidth="2.5" />
      <He x={56} y={160} className={greenInk}>ניקוז עיבוי</He>
      {[150, 178].map((x) => <circle key={x} cx={x} cy="124" r="10" className={`${paper} ${blue}`} strokeWidth="2.5" />)}
      <He x={164} y={108} className={blueInk}>מים מקוררים</He>
      <Path d="M126 142 V204 M202 142 V204" className={line} width={1.2} dash="4 3" />
      <He x={164} y={166} className={soft}>מרחב פנוי</He>
      <He x={164} y={180} className={soft}>לשירות</He>
      <circle cx="290" cy="124" r="7" className={`${paper} ${red}`} strokeWidth="2.5" />
      <Path d="M290 131 V212 M284 214 H296" className={red} width={2.5} />
      <He x={302} y={160} anchor="end" className={redInk}>מתזים</He>
      <Path d="M10 206 H126 M202 206 H350" width={4} />
      <rect x="128" y="203" width="72" height="6" className="fill-amber-500" />
      <He x={164} y={228} bold>פתח שירות</He>
      <He x={56} y={228} className={soft}>תקרה מונמכת</He>
    </Drawing>
  );
}

/** Finding F-02: the fall that 14 m of condensate pipe needs, against the height that is there. */
export function CeilingFallLimit() {
  const y = (cm: number) => 56 + cm * 6;
  return (
    <Drawing title="14 מטר של ניקוז עיבוי" width={W} height={196} label="חתך לאורך צינור הניקוז בקומה 3. הצינור יוצא מהמפוח נחשון בצד ימין ויורד לאורך 14 מטר עד הפיר בצד שמאל. בשיפוע של אחוז אחד הוא צריך לרדת 14 סנטימטר, ובחלל יש 11 סנטימטר. בקטע האחרון הצינור יורד מתחת לגבול." note="הגובה מוגדל ביחס לאורך. הנתונים: ממצא F-02 בבניין הליווי.">
      <Box x={292} y={26} w={58} h={42}><He x={321} y={44} bold>מפוח</He><He x={321} y={59} bold>נחשון</He></Box>
      <rect x="18" y="20" width="30" height="146" className={`${panel} ${line}`} strokeWidth="1.5" />
      <He x={33} y={14} bold>הפיר</He>
      <Path d={`M48 ${y(11)} H292`} className={red} width={1.5} dash="5 4" />
      <He x={290} y={y(11) + 16} anchor="start" className={redInk}>הגבול שנמדד</He>
      <Path d={`M292 ${y(0)} L48 ${y(14)}`} className={green} width={4} />
      <Path d={`M48 ${y(0)} H292`} width={1} dash="2 3" />
      <Path d={`M66 ${y(0) + 2} V${y(14) - 6}`} className={green} width={1.2} />
      <En x={72} y={y(5)} anchor="start" className={greenInk}>14 cm</En>
      <Path d={`M212 ${y(0) + 2} V${y(11) - 2}`} className={red} width={1.2} />
      <En x={218} y={y(9)} anchor="start" className={redInk}>11 cm</En>
      <Path d="M48 176 H292 M48 170 V182 M292 170 V182" width={1.2} />
      <rect x="146" y="166" width="48" height="18" className={paper} />
      <En x={170} y={180}>14 m</En>
      <En x={170} y={46} className={greenInk}>1%</En>
    </Drawing>
  );
}

/** Four trades on one plan. The clashes are numbered and the lesson asks what each one is. */
export function ClashPlan() {
  return (
    <Drawing title="ארבעה תחומים על תוכנית אחת" width={W} height={250} label="מבט מלמעלה על תקרת מסדרון. נקודה 1: מוביל כבלים חוצה תעלת אוויר באותו גובה. נקודה 2: צינור ניקוז עיבוי חוצה את מוביל הכבלים. נקודה 3: מגש תקשורת עובר בתוך אזור השירות שלפני המפוח נחשון. נקודה 4: מתז וגוף תאורה מסומנים באותו מקום." note="תוכנית לתרגול, לא קומה מסוימת בבניין הליווי.">
      <rect x="10" y="10" width="340" height="196" className={`fill-none ${line}`} strokeWidth="2" />
      <rect x="12" y="44" width="336" height="36" className={`${panel} ${blue}`} strokeWidth="2" />
      <He x={236} y={66} bold className={blueInk}>תעלת אוויר</He>
      <rect x="88" y="12" width="22" height="192" className="fill-amber-300/60 stroke-amber-700 dark:fill-amber-700/50 dark:stroke-amber-400" strokeWidth="1.5" />
      <Path d="M226 146 V112 H12" className={green} width={4} />
      <He x={178} y={104} bold className={greenInk}>ניקוז עיבוי</He>
      <Box x={196} y={146} w={72} h={26}><He x={232} y={163} bold>מפוח נחשון</He></Box>
      <rect x="196" y="174" width="72" height="28" className={`fill-none ${red}`} strokeWidth="1.5" strokeDasharray="4 3" />
      <rect x="112" y="184" width="236" height="10" className="fill-amber-300/60 stroke-amber-700 dark:fill-amber-700/50 dark:stroke-amber-400" strokeWidth="1.2" />
      <rect x="300" y="104" width="34" height="18" className={`${paper} ${line}`} strokeWidth="1.5" />
      <circle cx="317" cy="113" r="4" className="fill-rose-600" />
      <Pin x={99} y={62} n={1} /><Pin x={99} y={112} n={2} /><Pin x={232} y={189} n={3} /><Pin x={317} y={136} n={4} />
      <rect x="334" y="218" width="12" height="12" className="fill-amber-300/60 stroke-amber-700 dark:fill-amber-700/50 dark:stroke-amber-400" /><He x={328} y={228} anchor="start">מובילי כבלים</He>
      <rect x="216" y="218" width="12" height="12" className={`fill-none ${red}`} strokeDasharray="4 3" /><He x={210} y={228} anchor="start">אזור שירות</He>
      <circle cx="120" cy="224" r="4" className="fill-rose-600" /><He x={110} y={228} anchor="start">מתז</He>
      <rect x="54" y="218" width="18" height="12" className={`${paper} ${line}`} strokeWidth="1.5" /><He x={48} y={228} anchor="start">תאורה</He>
    </Drawing>
  );
}

/** A cable penetration: the section, and two ways the opening may look from the front. */
export function FirestopSection() {
  const bundle = [[0, 0], [14, 0], [28, 0], [7, 12], [21, 12], [0, 24], [14, 24], [28, 24]] as const;
  const front = (x: number, name: string, filled: boolean) => (
    <g>
      <rect x={x} y="170" width="130" height="84" className={concrete} />
      <rect x={x + 26} y="184" width="78" height="56" className={`fill-orange-300 dark:fill-orange-800 ${line}`} strokeWidth="1.5" />
      {!filled && <rect x={x + 44} y="195" width="42" height="36" rx="8" className={paper} />}
      {bundle.map(([dx, dy]) => <circle key={`${dx}-${dy}`} cx={x + 51 + dx} cy={200 + dy} r="5.5" className={cable} strokeWidth="1" />)}
      <He x={x + 65} y={272} bold>{name}</He>
    </g>
  );
  return (
    <Drawing title="מעבר כבלים בקיר אש" width={W} height={282} label="למעלה, חתך בקיר: נקודה 1 היא הקיר עצמו, 2 הכבלים שעוברים בו, 3 עומק חומר האיטום, 4 הרווחים שבין הכבלים, ו-5 שלט הזיהוי שליד המעבר. למטה, מבט חזיתי על שני פתחים. בפתח א החומר מקיף כל כבל. בפתח ב החומר נמצא רק מסביב לצרור, ובין הכבלים נשארו חללים.">
      <rect x="140" y="12" width="80" height="136" className={concrete} />
      <rect x="140" y="50" width="80" height="60" className={`fill-orange-300 dark:fill-orange-800 ${line}`} strokeWidth="1.5" />
      {[60, 74, 88, 102].map((y) => <Path key={y} d={`M30 ${y} H330`} width={5} />)}
      <rect x="226" y="22" width="26" height="16" className={`${paper} ${line}`} strokeWidth="1.2" />
      <Pin x={180} y={30} n={1} /><Pin x={52} y={81} n={2} /><Pin x={180} y={131} n={3} /><Path d="M144 116 H216" className={red} width={1.5} /><Head x={140} y={116} to="left" className={redInk} /><Head x={220} y={116} to="right" className={redInk} />
      <Pin x={180} y={81} n={4} /><Pin x={264} y={30} n={5} />
      <He x={344} y={134} anchor="start" className={soft}>חתך</He>
      <Path d="M14 156 H346" className={grid} width={1} />
      {front(206, "פתח א", true)}
      {front(24, "פתח ב", false)}
    </Drawing>
  );
}

/** The milestones of the companion building and what each one waits for. Time runs from right to left. */
export function WorkSequence() {
  const rows = [
    { t: "סגירת תקרות 1 עד 4", w: 20 },
    { t: "סגירת תקרות 5 עד 8", w: 24 },
    { t: "חשמל קבוע", w: 30 },
    { t: "הפעלת מיזוג", w: 32 },
    { t: "בדיקות מערכות אש", w: 36 },
    { t: "בדיקת אינטגרציה", w: 38 },
    { t: "בקשה לתעודת גמר", w: 40 },
    { t: "כניסת השוכר הראשון", w: 42 },
  ];
  const x = (w: number) => 214 - ((w - 20) / 22) * 188;
  const y = (i: number) => 26 + i * 28;
  return (
    <Drawing title="אבני הדרך של בניין הליווי" width={W} height={262} label="לוח זמנים מימין לשמאל. סגירת תקרות 1 עד 4 בשבוע 20, תקרות 5 עד 8 בשבוע 24, חשמל קבוע בשבוע 30, הפעלת מיזוג 32, בדיקות מערכות אש 36, בדיקת אינטגרציה 38, בקשה לתעודת גמר 40, וכניסת השוכר הראשון 42. מחשמל קבוע ועד כניסת השוכר כל אבן דרך מחכה לקודמת.">
      {rows.map((r, i) => (
        <g key={r.t}>
          <line x1="14" x2="222" y1={y(i)} y2={y(i)} className={grid} />
          <He x={352} y={y(i) + 4} anchor="start" bold={r.w === 30}>{r.t}</He>
          {i > 2 && <Path d={`M${x(rows[i - 1]!.w)} ${y(i - 1) + 12} V${y(i)} H${x(r.w) + 13}`} className={blue} width={2} />}
          <circle cx={x(r.w)} cy={y(i)} r="11" className={r.w === 30 ? "fill-amber-300 stroke-amber-800" : `${paper} ${i > 2 ? blue : line}`} strokeWidth="2" />
          <text x={x(r.w)} y={y(i) + 4} textAnchor="middle" fontSize="11" fontWeight="700" className={r.w === 30 ? "fill-slate-900" : "fill-slate-800 dark:fill-slate-200"}>{r.w}</text>
        </g>
      ))}
      <He x={180} y={252} className={soft}>בעיגול: מספר השבוע. הקו הכחול: מה מחכה למה</He>
    </Drawing>
  );
}

/** Conduit routes in an open wall. The lesson asks which of them may be closed. */
export function WallRoutes() {
  const y = (m: number) => 214 - m * 70;
  const outlet = (x: number, m: number) => <rect x={x - 6} y={y(m) - 6} width="12" height="12" className={`${paper} ${line}`} strokeWidth="2" />;
  return (
    <Drawing title="ארבעה תוואים בקיר פתוח" width={W} height={246} label="מבט חזיתי על קיר לפני סגירה, גובה 2.7 מטר, עם קו מקווקו בגובה 1.80 מטר. תוואי 1 יורד אנכית מתיבה ליד התקרה אל שקע נמוך. תוואי 2 עובר באלכסון מהתיבה אל מפסק. תוואי 3 עובר אופקית, בגובה 40 סנטימטר, בין שני שקעים במרחק 90 סנטימטר. תוואי 4 מחבר שני שקעים סמוכים במרחק 25 סנטימטר, באותו גובה.">
      <rect x="10" y={y(2.7)} width="340" height={2.7 * 70} className={panel} />
      <Path d={`M10 ${y(0)} H350`} width={3} /><Path d={`M10 ${y(2.7)} H350`} width={3} />
      <Path d={`M10 ${y(1.8)} H350`} dash="6 4" width={1.5} />
      <En x={14} y={y(1.8) - 6} anchor="start">1.80 m</En>
      <Path d={`M322 ${y(2.4)} V${y(0.4)}`} className={blue} width={3} />
      <Path d={`M322 ${y(2.4)} L240 ${y(1.1)}`} className={blue} width={3} />
      <Path d={`M206 ${y(0.4)} H143`} className={blue} width={3} />
      <Path d={`M84 ${y(0.4)} H66.5`} className={blue} width={3} />
      <Path d={`M143 ${y(0.4)} V${y(2.7)} M84 ${y(0.4)} V${y(2.7)}`} className={blue} width={3} />
      {outlet(322, 2.4)}{outlet(322, 0.4)}{outlet(240, 1.1)}{outlet(206, 0.4)}{outlet(143, 0.4)}{outlet(84, 0.4)}{outlet(66.5, 0.4)}
      <Pin x={322} y={y(1.3)} n={1} /><Pin x={280} y={y(1.73)} n={2} /><Pin x={174} y={y(0.4) - 18} n={3} /><Pin x={62} y={y(0.4) - 22} n={4} />
      <En x={174} y={y(0.4) + 18}>90 cm</En><En x={75} y={y(0.4) + 18}>25 cm</En>
      <He x={180} y={236} className={soft}>רצפה</He>
    </Drawing>
  );
}

/** The points of the foundation earth that a supervisor sees once, and has to have on record. */
export function EarthEvidencePoints() {
  return (
    <Drawing title="שבע נקודות לתיעוד" width={W} height={306} label="חתך סכמטי במבנה. 1: טבעת הגישור בתוך היסוד לפני היציקה. 2: ריתוך או הידוק בין חלקי הטבעת. 3: גשר גמיש מעל תפר התפשטות. 4: יציאת חוץ מכל צד של המבנה. 5: המוליך שעולה מהטבעת אל הפס. 6: פס השוואת הפוטנציאלים ועליו חיבורים מסומנים. 7: החיבור בין המוליך המקביל למוליך ההארקה הראשי בקומה רביעית ובקומה העליונה." note="סכמה, לא בקנה מידה ולא תוכנית של בניין הליווי.">
      <rect x="60" y="14" width="240" height="226" className={`${panel} ${line}`} strokeWidth="2" />
      {[54, 94, 134, 174].map((y) => <Path key={y} d={`M60 ${y} H300`} width={1.5} />)}
      <Path d="M8 180 H60 M300 180 H352" width={2} dash="6 4" />
      <He x={330} y={172} className={soft}>קרקע</He>
      <rect x="44" y="240" width="272" height="34" className={concrete} />
      <Path d="M54 257 H174 M190 257 H306" className={green} width={4} />
      <Path d="M182 240 V274" className={red} width={1.5} dash="3 2" />
      <Path d="M174 257 q8 -12 16 0" className={green} width={3} />
      <Path d="M54 257 H26 V196 M306 257 H334 V196" className={green} width={3} />
      <circle cx="26" cy="194" r="4" className={paper} /><circle cx="26" cy="194" r="4" className={`fill-none ${green}`} strokeWidth="2" /><circle cx="334" cy="194" r="4" className={`fill-none ${green}`} strokeWidth="2" />
      <Path d="M250 257 V214" className={green} width={3} />
      <rect x="196" y="206" width="78" height="9" className="fill-amber-600" />
      <He x={236} y={198} bold>הפס</He>
      <Path d="M206 206 V24" className={green} width={3} />
      <Path d="M100 257 V24" className={green} width={3} />
      <Path d="M100 114 H206 M100 26 H206" className={green} width={2} />
      <He x={196} y={164} anchor="start">מוליך ראשי</He><He x={108} y={74} anchor="end">מוליך מקביל</He>
      <Pin x={280} y={257} n={1} /><Pin x={142} y={257} n={2} /><Pin x={182} y={230} n={3} /><Pin x={26} y={222} n={4} /><Pin x={334} y={222} n={4} /><Pin x={262} y={229} n={5} /><Pin x={286} y={207} n={6} /><Pin x={153} y={114} n={7} /><Pin x={153} y={26} n={7} />
      <He x={180} y={294} className={soft}>היסוד, לפני היציקה</He>
    </Drawing>
  );
}

/** A distribution board as the supervisor sees it, with the door open by an electrician and the covers on. */
export function PanelFrontView() {
  const row = (y: number, used: number) => (
    <g>
      <rect x="42" y={y} width="176" height="32" className={`${paper} ${line}`} strokeWidth="1.2" />
      {Array.from({ length: 11 }, (_, i) => i < used
        ? <g key={i}><rect x={44 + i * 15.8} y={y + 2} width="14" height="28" className={`${panel} ${line}`} strokeWidth="1" /><rect x={48.5 + i * 15.8} y={y + 9} width="5" height="10" className="fill-slate-700 dark:fill-slate-300" /></g>
        : <rect key={i} x={44 + i * 15.8} y={y + 2} width="14" height="28" className={`fill-none ${line}`} strokeWidth="1" strokeDasharray="2 2" />)}
      <rect x="42" y={y + 35} width="176" height="9" className="fill-amber-200 dark:fill-amber-900" />
    </g>
  );
  return (
    <Drawing title="לוח קומתי, מבט מהחזית" width={W} height={296} label="לוח חשמל עם כיסויים סגורים ודלת פתוחה. 1: לוחית הזיהוי של היצרן. 2: מפסק ראשי עם גודל וכוונון. 3: שורת סימון מתחת לכל שורת מבטחים. 4: מקומות שמורים. 5: כיסויים שסוגרים את החלקים החיים. 6: תרשים מעודכן בכיס שעל הדלת. 7: כבלים נכנסים, מסומנים לפי ייעוד." note="סכמה. ההסבר לכל מספר בטבלה שמתחת.">
      <rect x="28" y="14" width="204" height="222" rx="4" className={`${panel} ${line}`} strokeWidth="2.5" />
      <rect x="232" y="14" width="84" height="222" rx="4" className={`${paper} ${line}`} strokeWidth="2" />
      <rect x="42" y="24" width="60" height="24" className={`${paper} ${line}`} strokeWidth="1.2" />
      <En x={72} y={40} size={10}>DB-05</En>
      <rect x="128" y="24" width="44" height="40" className={`${paper} ${line}`} strokeWidth="1.5" /><rect x="144" y="34" width="12" height="20" className="fill-slate-700 dark:fill-slate-300" />
      {row(76, 11)}{row(128, 10)}{row(180, 6)}
      <rect x="246" y="84" width="56" height="74" className={`fill-slate-50 dark:fill-slate-800 ${line}`} strokeWidth="1.5" />
      <Path d="M274 94 V112 M256 112 H292 M256 112 V126 M274 112 V126 M292 112 V126 M252 130 h8 M270 130 h8 M288 130 h8" className={blue} width={1.5} />
      {[60, 84, 108, 132, 156, 180, 204].map((x) => <g key={x}><Path d={`M${x} 236 V280`} width={4} /><rect x={x - 6} y="250" width="12" height="9" className="fill-amber-300 stroke-amber-800" /></g>)}
      <Pin x={112} y={36} n={1} /><Pin x={184} y={44} n={2} /><Pin x={130} y={115} n={3} /><Pin x={178} y={196} n={4} /><Pin x={219} y={64} n={5} /><Pin x={274} y={172} n={6} /><Pin x={226} y={266} n={7} />
      <He x={274} y={36} className={soft}>הדלת</He>
    </Drawing>
  );
}

/** The states of mains, generator and emergency board during a test, from right to left. Not to scale. */
export function ChangeoverTimeline() {
  const lane = (y: number, name: string) => (
    <g>
      <He x={352} y={y + 13} anchor="start" bold>{name}</He>
      <rect x="12" y={y} width="264" height="18" className={`fill-none ${grid}`} strokeWidth="1" />
    </g>
  );
  const marks = [[226, "1"], [190, "2"], [164, "3"], [106, "4"], [74, "5"], [38, "6"]] as const;
  return (
    <Drawing title="מה מזין את לוח החירום, רגע אחרי רגע" width={W} height={244} label="ציר זמן מימין לשמאל. ברגע 1 הרשת מנותקת. ברגע 2 הגנרטור מוכן, מתח ותדר יציבים. ברגע 3 המחלף סוגר על הגנרטור. ברגע 4 הרשת חוזרת. ברגע 5 אחרי השהיה, המחלף פותח מהגנרטור וסוגר על הרשת. ברגע 6 הגנרטור נעצר אחרי ריצת קירור. לוח החירום בלי מתח בין 1 ל-3, ושוב לרגע קצר ב-5." note="לא בקנה מידה. את השעות והשניות רושמים בבדיקה עצמה.">
      {lane(36, "הרשת")}{lane(76, "הגנרטור")}{lane(116, "לוח החירום")}
      <rect x="226" y="36" width="50" height="18" className="fill-brand-700" /><rect x="12" y="36" width="94" height="18" className="fill-brand-700" />
      <rect x="190" y="76" width="28" height="18" className="fill-emerald-300 dark:fill-emerald-800" /><rect x="38" y="76" width="152" height="18" className="fill-emerald-600" />
      <rect x="226" y="116" width="50" height="18" className="fill-brand-700" /><rect x="78" y="116" width="86" height="18" className="fill-emerald-600" /><rect x="12" y="116" width="58" height="18" className="fill-brand-700" />
      {marks.map(([x, n]) => <g key={n}><Path d={`M${x} 28 V142`} width={1} dash="3 3" /><Pin x={x} y={18} n={Number(n)} /></g>)}
      <He x={195} y={156} className={redInk} bold>בלי מתח</He><Path d="M166 144 H224" className={red} width={2} />
      <He x={74} y={156} className={redInk} bold>הפסקה קצרה</He><Path d="M69 144 H79" className={red} width={2} />
      <Path d="M20 172 H276" width={1.2} /><Head x={12} y={172} to="left" /><He x={316} y={176} className={soft}>הזמן</He>
      <rect x="338" y="192" width="12" height="12" className="fill-brand-700" /><He x={332} y={202} anchor="start">מתח מהרשת</He>
      <rect x="220" y="192" width="12" height="12" className="fill-emerald-600" /><He x={214} y={202} anchor="start">מתח מהגנרטור</He>
      <rect x="92" y="192" width="12" height="12" className="fill-emerald-300 dark:fill-emerald-800" /><He x={86} y={202} anchor="start">מתניע</He>
      <He x={180} y={228}>המחלף פותח מקור אחד לפני שהוא סוגר על השני</He>
    </Drawing>
  );
}

/** Light readings at floor level along an escape corridor. */
export function LuxRoute() {
  const pts = [[36, "3.1"], [92, "62"], [156, "1.4"], [216, "48"], [272, "2.0"], [326, "5.5"]] as const;
  return (
    <Drawing title="שש מדידות לאורך המסדרון" width={W} height={176} label="מבט מלמעלה על מסדרון מילוט אל חדר המדרגות. שני גופי תאורת חירום. ערכי ההארה ברצפה, משמאל לימין: 3.1, 62, 1.4, 48, 2.0 ו-5.5 לוקס. הערכים הגבוהים מתחת לגופים, והנמוך ביניהם." note="נתונים לתרגול, ביחידות לוקס, בגובה ההליכה.">
      <rect x="10" y="36" width="340" height="84" className={`${panel} ${line}`} strokeWidth="2" />
      <rect x="6" y="60" width="8" height="36" className="fill-emerald-600" />
      <He x={12} y={26} anchor="end" className={greenInk} bold>ST-1</He>
      {[92, 216].map((x) => <g key={x}><circle cx={x} cy="78" r="26" className="fill-amber-300/40" /><rect x={x - 13} y="50" width="26" height="8" rx="2" className="fill-amber-400 stroke-amber-700" /></g>)}
      <Path d="M340 78 H28" className={green} width={1.5} dash="5 4" /><Head x={20} y={78} to="left" className={greenInk} />
      {pts.map(([x, v]) => <g key={v}><circle cx={x} cy="78" r="5" className={`${paper} ${line}`} strokeWidth="2" /><En x={x} y={104} size={12}>{v}</En></g>)}
      <He x={346} y={26} anchor="start" className={soft}>כיוון היציאה: שמאלה</He>
      <rect x="250" y="138" width="26" height="8" rx="2" className="fill-amber-400 stroke-amber-700" /><He x={242} y={146} anchor="start">גוף תאורת חירום</He>
      <circle cx="126" cy="142" r="5" className={`${paper} ${line}`} strokeWidth="2" /><He x={114} y={146} anchor="start">נקודת מדידה</He>
    </Drawing>
  );
}
