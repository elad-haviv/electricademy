/**
 * The operating regime of the companion building, reduced to eight systems. It is our example: each row follows
 * a row of the general table in Fire Commissioner directive 536 (version 4), and a real building has its own approved regime.
 */
export const SYSTEMS = [
  { key: "sounder", name: "צופרים ונצנצים", column: "E" },
  { key: "pa", name: "הודעת כריזה", column: "D" },
  { key: "ac", name: "הפסקת מיזוג ואוורור", column: "I" },
  { key: "smoke", name: "שחרור עשן מהלובי הקומתי", column: "F" },
  { key: "stair", name: "דחיסת אוויר לחדרי המדרגות", column: "L" },
  { key: "doors", name: "שחרור דלתות אש שמוחזקות פתוחות", column: "O" },
  { key: "lifts", name: "מעליות לקומות שנקבעו", column: "P" },
  { key: "access", name: "שחרור דלתות מבוקרות", column: "Q" },
] as const;

export type SystemKey = (typeof SYSTEMS)[number]["key"];

export const SCENARIOS: { name: string; row: number; acts: SystemKey[]; note: string; odd: { system: SystemKey; seen: string; why: string } }[] = [
  {
    name: "גלאי ראשון בשטח משרדים, קומה 6",
    row: 6,
    acts: ["sounder", "pa", "ac", "doors"],
    note: "הצופרים והכריזה פועלים לפי מנגנון אימות האזעקה, כשהוא מאושר לבניין. גלאי ראשון במשרדים לא מוריד מעליות ולא משחרר דלתות מבוקרות.",
    odd: { system: "lifts", seen: "המעליות ירדו לקומת הכניסה", why: "גם פעולה שלא הייתה אמורה לקרות היא כישלון. מישהו תכנת את המעליות לגלאי הראשון, או שהשורה הוחלפה בשורה אחרת." },
  },
  {
    name: "גלאי שני באותו אזור, קומה 6",
    row: 7,
    acts: ["sounder", "pa", "ac", "doors", "access"],
    note: "הגלאי השני מוסיף את שחרור הדלתות המבוקרות. גם עכשיו אין הורדת מעליות ואין שחרור עשן מהלובי.",
    odd: { system: "access", seen: "דלת מבוקרת אחת נשארה נעולה", why: "ההתראה ברכזת תקינה, ולכן קל לפספס את זה. צריך לעמוד ליד הדלת ולנסות לפתוח אותה, ולא להסתפק בחיווי." },
  },
  {
    name: "מפסק זרימה של המתזים בקומת משרדים",
    row: 8,
    acts: ["sounder", "pa", "ac", "smoke", "stair", "doors", "lifts", "access"],
    note: "זרימה במתזים מפעילה את כל שמונה המערכות שבטבלה המקוצרת שלנו.",
    odd: { system: "ac", seen: "המפוחים בקומה המשיכו לעבוד", why: "מיזוג שממשיך לעבוד מפזר עשן ומפריע לשחרור העשן. בודקים את שרשרת הפיקוד מהרכזת ועד הלוח הקומתי." },
  },
  {
    name: "מפסק זרימה בחניון",
    row: 10,
    acts: ["sounder", "pa", "smoke", "stair", "lifts", "access"],
    note: "בשורה הזאת אין הפסקת מיזוג מרכזי, ובהפרדות האש פועלים התריסים (עמודה N) ולא הדלתות. הצופרים והכריזה פועלים בכל קומות החניון. מפוחי החניון עצמם פועלים לפי התכנון ההנדסי, ולכן הם מופיעים בעמודה נפרדת בטבלה המלאה.",
    odd: { system: "stair", seen: "מפוח אחד מתוך שניים לא התחיל", why: "חדר מדרגות אחד קיבל לחץ והשני לא. לכן בודקים כל מפוח וכל חדר מדרגות בנפרד, ולא רק את החיווי הכללי." },
  },
  {
    name: "גלאי בתוך חדר מדרגות מוגן",
    row: 5,
    acts: ["pa", "stair"],
    note: "מפוח הדחיסה מופעל אם עמד, וממשיך לפעול אם כבר עבד. מדפי שחרור העשן בראש חדר המדרגות נפתחים. גלאי בתעלת היניקה של המפוח הוא מקרה אחר: הוא מפסיק את המפוח.",
    odd: { system: "stair", seen: "מפוח הדחיסה נעצר", why: "כנראה הוחלפו שני גלאים: זה שבחדר המדרגות וזה שבתעלת היניקה. בודקים כתובת מול מיקום." },
  },
];
