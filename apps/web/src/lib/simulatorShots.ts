/**
 * Screenshots of the simulators that have a site of their own, for the home page and /simulators. `stop` is the piece of
 * equipment in the 3D world (lib/world/world.js) that the simulator is about.
 */
export const SIMULATOR_SHOTS = [
  {
    slug: "hv-edu",
    stop: "mv",
    code: "SIM-01 · 24kV",
    title: "לוחות מיתוג מתח בינוני בתלת־ממד",
    subtitle: "יחידות תפקוד של לוח SM6, סדר פעולות מיתוג, נעילות מכניות וחשמליות ותרגילי נוהל.",
    shots: [
      { src: "/images/labs/hv-edu-lineup.webp", caption: "לוח SM6 שלם בתלת־ממד: מפעילים מפסקים ומנתקים עם נעילות" },
      { src: "/images/labs/hv-edu-units.webp", caption: "קטלוג יחידות התפקוד: IM, QM, PM, DM1 ועוד" },
    ],
  },
  {
    slug: "genset-edu",
    stop: "gens",
    code: "SIM-02 · GENSET",
    title: "גנרטורים: תורת פעולה ובטיחות",
    subtitle: "גנרטור דיזל בתלת־ממד, חדר גנרטור עם מפגעים וסימולטור העברה (ATS).",
    shots: [
      { src: "/images/labs/genset-explorer.webp", caption: "סייר גנרטור דיזל בתלת־ממד, רכיב אחר רכיב" },
      { src: "/images/labs/genset-simulator.webp", caption: "סימולטור מערכת חשמל ו־ATS: רשת, גנרטור ועומסים" },
    ],
  },
  {
    slug: "protect-edu",
    stop: "unit",
    code: "SIM-03 · TT / TN",
    title: "הגנה בפני חשמול והארקות",
    subtitle: "הארקת הגנה, איפוס, מפסק פחת, שנאי הפרדה, בידוד כפול, SELV/PELV ושוות פוטנציאל.",
    shots: [
      { src: "/images/labs/protect-rcd.webp", caption: "מפסק מגן (פחת): סופרים את הזרם שחוזר" },
      { src: "/images/labs/protect-tn.webp", caption: "איפוס (TN): הופכים תקלה לקצר כדי שההגנה תנתק" },
    ],
  },
  {
    slug: "agl-edu",
    stop: "runway",
    code: "SIM-04 · AGL / CCR",
    title: "תאורת שדות תעופה ומעגלי זרם קבוע",
    subtitle: "ווסתי זרם קבוע (CCR), שנאי בידוד בטור, איתור קצרים ונתקים ובדיקות בידוד במעגל מסלול.",
    shots: [
      { src: "/images/labs/agl-find-short.webp", caption: "מצאו את הקצר: נועלים את הווסת, מפצלים את הלולאה ובודקים בידוד" },
      { src: "/images/labs/agl-series.webp", caption: "סימולטור מעגל טורי: זרם אחד, שמונה פנסים ווסת אחד" },
    ],
  },
  {
    slug: "ladder",
    stop: "plc",
    code: "SIM-05 · PLC",
    title: "תכנות בקרים בדיאגרמת סולם",
    subtitle: "כותבים תוכנית לבקר ומריצים אותה על מתקנים מדומים: התנעת מנוע, כוכב־משולש, מסוע ובקרת מפלס. שמונה תרגילים עם בדיקה אוטומטית.",
    shots: [
      { src: "/images/labs/ladder-simulation.webp", caption: "סימולציה: מנוע קדימה/אחורה פועל, עם לוח כניסות ויציאות ותרשים זמנים" },
      { src: "/images/labs/ladder-editor.webp", caption: "עורך הסולם: תוכנית להתנעת כוכב־משולש" },
    ],
  },
] as const;
