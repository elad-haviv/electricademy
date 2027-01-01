import { ACCESSIBILITY_CONTACT, PRIVACY_DETAILS, SITE_OWNER } from "./siteOwner";

/**
 * Short texts of the site itself that the owner can change from the site: the home page, the page of Flow Engine and the legal details.
 * The key is stored with the change, so don't rename one. Browser-safe.
 */
export const SITE_TEXTS = {
  "home.badge": { group: "home", label: "דף הבית: תווית מעל הכותרת", text: "מאפס למומחיות" },
  "home.title-start": { group: "home", label: "דף הבית: תחילת הכותרת", text: "מהתחנה" },
  "home.title-mark": { group: "home", label: "דף הבית: החלק המודגש בכותרת", text: "עד השקע" },
  "home.title-end": { group: "home", label: "דף הבית: סוף הכותרת", text: "שלכם" },
  "home.intro": {
    group: "home",
    label: "דף הבית: פתיח",
    text: "כל מה שלומדים כאן יושב על קו אחד. גוללים, והמתח יורד מ־400 אלף וולט עד 230. מסלולי לימוד, סימולטורים, מחשבונים והכנה לבחינות הרישוי, בעברית.",
  },
  "home.start": { group: "home", label: "דף הבית: הכפתור הראשי", text: "מתחילים מאפס" },
  "home.stop-sub-title": { group: "home", label: "דף הבית, תחנת משנה: כותרת", text: "תחנת משנה" },
  "home.stop-sub-text": { group: "home", label: "דף הבית, תחנת משנה: הסבר", text: "שנאים מורידים את המתח בשלבים, ומפסקים מגינים על כל חלק ברשת בנפרד." },
  "home.stop-pole-title": { group: "home", label: "דף הבית, רשת החלוקה: כותרת", text: "רשת החלוקה" },
  "home.stop-pole-text": { group: "home", label: "דף הבית, רשת החלוקה: הסבר", text: "22 קילו־וולט. בישראל זה נקרא \"מתח גבוה\", ובאנגלית Medium Voltage, מתח בינוני. מכאן יוצאים קווים לשכונות, למפעלים ולשדות התעופה." },
  "home.stop-station-title": { group: "home", label: "דף הבית, תחנת הטרנספורמציה: כותרת", text: "תחנת הטרנספורמציה" },
  "home.stop-station-text": { group: "home", label: "דף הבית, תחנת הטרנספורמציה: הסבר", text: "מסדר מתח גבוה מקבל את הקו ומזין שני שנאים יבשים. מכל שנאי יוצאים 400 וולט אל הלוח הראשי." },
  "home.stop-lv-title": { group: "home", label: "דף הבית, לוח מתח נמוך: כותרת", text: "לוח מתח נמוך" },
  "home.stop-lv-text": { group: "home", label: "דף הבית, לוח מתח נמוך: הסבר", text: "הפעילו מפסק או צרו קצר, והלוח מגיב. זו רשת לדוגמה, קטנה מהמתקן." },
  "home.stop-backup-title": { group: "home", label: "דף הבית, כשהרשת נופלת: כותרת", text: "כשהרשת נופלת" },
  "home.stop-backup-text": { group: "home", label: "דף הבית, כשהרשת נופלת: הסבר", text: "האל־פסק מחזיק את השרתים בלי הפסקה, עד ששלושה גנרטורים עולים, מסתנכרנים ולוקחים את העומס." },
  "home.stop-loads-title": { group: "home", label: "דף הבית, מי צריך את החשמל: כותרת", text: "מי צריך את החשמל" },
  "home.stop-loads-text": { group: "home", label: "דף הבית, מי צריך את החשמל: הסבר", text: "חוות שרתים, צ׳ילרים על הגג ומכון שאיבה. לכל אחד סדר חזרה אחר אחרי הפסקה." },
  "home.stop-scada-title": { group: "home", label: "דף הבית, חדר הבקרה: כותרת", text: "חדר הבקרה" },
  "home.stop-scada-text": { group: "home", label: "דף הבית, חדר הבקרה: הסבר", text: "מערכת SCADA אוספת את מצב המפסקים והמדידות מכל המתקן, ומציגה אותם בתרשים אחד." },
  "home.stop-flat-title": { group: "home", label: "דף הבית, הדירה והשקע: כותרת", text: "הדירה והשקע" },
  "home.stop-flat-text": { group: "home", label: "דף הבית, הדירה והשקע: הסבר", text: "פאזה, אפס והארקה. כאן מתחילים, וכאן פוגשים את מפסק המגן (ממסר פחת)." },
  "facility.title": { group: "home", label: "עמוד המתקן: כותרת", text: "המתקן" },
  "facility.intro": { group: "home", label: "עמוד המתקן: פתיח", text: "מפילים את הרשת, ורואים איך המתקן חוזר לעבוד: מצברים, גנרטורים, סנכרון ועומסים לפי סדר." },
  "home.tracks-title": { group: "home", label: "דף הבית: כותרת המסלולים", text: "למי זה מתאים? מתחילים כאן" },
  "home.tracks-intro": {
    group: "home",
    label: "דף הבית: הסבר על המסלולים",
    text: "מלימודי יסוד חינמיים ועד התמחות במערכות הספק. אפשר להתחיל בכל נקודה ולהתקדם הלאה.",
  },
  "home.courses-title": { group: "home", label: "דף הבית: כותרת הקורסים", text: "קורסים שלמים" },
  "home.articles-title": { group: "home", label: "דף הבית: כותרת המאמרים", text: "מאמרים ומדריכי שטח" },
  "home.community-title": { group: "home", label: "דף הבית: כותרת הקהילה", text: "שואלים, עונים, לומדים יחד" },
  "home.community-text": {
    group: "home",
    label: "דף הבית: הסבר על הקהילה",
    text: "מתלמידי בגרות ועד מהנדסי מערכות הספק: הארקות, הגנות, תכנון ושחזורי שאלות מוועדות הרישוי.",
  },
  "tracks.title": { group: "home", label: "עמוד המסלולים: כותרת", text: "מסלולי לימוד" },
  "tracks.intro": { group: "home", label: "עמוד המסלולים: תת־כותרת", text: "From Zero to Hero: מהיסודות ועד מערכות הספק ובחינות רישוי." },
  "articles.title": { group: "home", label: "עמוד המאמרים: כותרת", text: "מאמרים וחדשות" },
  "articles.intro": { group: "home", label: "עמוד המאמרים: תת־כותרת", text: "מערכות הספק, תקנות, מתקנים וחידושים בעולם החשמל." },
  "simulators.title": { group: "home", label: "עמוד הסימולטורים: כותרת", text: "סימולטורים ולומדות" },
  "simulators.intro": { group: "home", label: "עמוד הסימולטורים: תת־כותרת", text: "לומדים בידיים: מודלים בתלת־ממד, תרגילי נוהל ותרחישי תקלות." },
  "flow-engine.title": { group: "flow-engine", label: "Flow Engine: כותרת", text: "משרטטים רשת חשמל, ומפעילים אותה" },
  "flow-engine.intro": { group: "flow-engine", label: "Flow Engine: פתיח", text: "עורך תרשימים חד־קוויים וסימולטור רשת בכלי אחד, בעברית. לחשמלאים, להנדסאים ולמהנדסים, וגם למי שעוד לומד." },
  "flow-engine.app-url": { group: "flow-engine", label: "Flow Engine: הכתובת שהכפתור פותח", text: "https://bluegrid-test.haviv.pro", isAddress: true },
  "flow-engine.demo-title": { group: "flow-engine", label: "Flow Engine: כותרת ההדגמה", text: "נסו רשת קטנה כאן בעמוד" },
  "flow-engine.demo-text": { group: "flow-engine", label: "Flow Engine: הסבר על ההדגמה", text: "זו גרסה מוקטנת של מצב הסימולציה. לוחצים על רכיב, רואים את הנתונים שלו ומפעילים אותו." },
  "flow-engine.draw-title": { group: "flow-engine", label: "Flow Engine: כותרת השרטוט", text: "משרטטים מתוך ספרייה של 40 רכיבים" },
  "flow-engine.draw-text": { group: "flow-engine", label: "Flow Engine: הסבר על השרטוט", text: "מרשת ההזנה והשנאי ועד המפסק והעומס, כולל גנרטורים, אל־פסק, מערכת סולארית ועמדות טעינה." },
  "flow-engine.calc-title": { group: "flow-engine", label: "Flow Engine: כותרת החישובים", text: "החישובים נעשים על אותו תרשים" },
  "flow-engine.calc-text": { group: "flow-engine", label: "Flow Engine: הסבר על החישובים", text: "משנים חתך של כבל או מפסק, והדוח מתעדכן לפי הרשת ששרטטתם." },
  "flow-engine.docs-title": { group: "flow-engine", label: "Flow Engine: כותרת המסמכים", text: "מהתרשים יוצאים גם המסמכים" },
  "flow-engine.docs-text": { group: "flow-engine", label: "Flow Engine: הסבר על המסמכים", text: "הנתונים כבר בשרטוט, ולכן לא מעתיקים אותם ביד. לפי סוג המסמך, מייצאים ל־Word, ל־Excel או ל־PDF." },
  "flow-engine.agl-title": { group: "flow-engine", label: "Flow Engine: כותרת תאורת המסלול", text: "גם תאורת מסלול בשדות תעופה" },
  "flow-engine.agl-text": { group: "flow-engine", label: "Flow Engine: הסבר על תאורת המסלול", text: "בונים את המעגל הטורי, מפעילים אותו ומתרגלים איתור תקלות." },
  "flow-engine.note": { group: "flow-engine", label: "Flow Engine: הערת אחריות", text: "Flow Engine הוא כלי עזר לתכנון ולתרגול, ונמצא עדיין בשלב ניסיוני. את תוצאות החישובים צריך לבדוק באופן עצמאי, ופקודת מיתוג טעונה אישור של מהנדס המתקן." },
  "owner.legal-name": { group: "owner", label: "שם העסק או החברה", text: SITE_OWNER.legalName },
  "owner.company-id": { group: "owner", label: "מספר חברה או עוסק", text: SITE_OWNER.companyId },
  "owner.address": { group: "owner", label: "כתובת למשלוח דואר", text: SITE_OWNER.postalAddress },
  "owner.privacy-email": { group: "owner", label: "מייל לפניות פרטיות", text: SITE_OWNER.privacyEmail },
  "owner.hosting": { group: "owner", label: "מיקום השרתים וספק האחסון", text: PRIVACY_DETAILS.hostingLocation },
  "owner.transfers": { group: "owner", label: "העברת מידע לחוץ לארץ", text: PRIVACY_DETAILS.internationalTransfers },
  "owner.minimum-age": { group: "owner", label: "גיל מינימלי לחשבון", text: PRIVACY_DETAILS.minimumAge },
  "owner.log-retention": { group: "owner", label: "משך שמירת יומני השרת", text: PRIVACY_DETAILS.logRetention },
  "owner.eu-representative": { group: "owner", label: "נציג באיחוד האירופי", text: PRIVACY_DETAILS.euRepresentative },
  "owner.privacy-updated": { group: "owner", label: "תאריך עדכון מדיניות הפרטיות", text: PRIVACY_DETAILS.privacyUpdated },
  "owner.accessibility-name": { group: "owner", label: "רכז/ת הנגישות", text: ACCESSIBILITY_CONTACT.coordinatorName },
  "owner.accessibility-phone": { group: "owner", label: "טלפון לפניות נגישות", text: ACCESSIBILITY_CONTACT.phone },
  "owner.accessibility-email": { group: "owner", label: "מייל לפניות נגישות", text: ACCESSIBILITY_CONTACT.email },
} as const satisfies Record<string, { group: "home" | "flow-engine" | "owner"; label: string; text: string; /** The address of a link, and checked as one. */ isAddress?: true }>;

/** The pictures of the dark block at the top of the site's own pages. The key is stored with a change, so don't rename one. */
export const SITE_IMAGES = {
  home: { label: "דף הבית", src: "/images/world/hero.webp", href: "/" },
  tracks: { label: "עמוד המסלולים", src: "/images/tracks/academic.webp", href: "/tracks", stage: "line" },
  simulators: { label: "עמוד הסימולטורים", src: "/images/simulators.webp", href: "/simulators" },
  community: { label: "עמוד הקהילה", src: "/images/community.webp", href: "/community" },
  law: { label: "חוק החשמל ותקנותיו", src: "/images/license-exam.webp", href: "/law", stage: "lv" },
  interpretations: { label: "פירושים לחוק החשמל", src: "/images/license-exam.webp", href: "/law/interpretations" },
  "license-exam": { label: "בחינות הרישוי", src: "/images/license-exam.webp", href: "/license-exam", stage: "dry" },
} as const satisfies Record<string, { label: string; src: string; href: string; /** A camera stop of the 3D world that stands in for the picture until the owner changes it. */ stage?: string }>;

export type SiteImageKey = keyof typeof SITE_IMAGES;

export type SiteTextKey = keyof typeof SITE_TEXTS;
