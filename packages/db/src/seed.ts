import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema });

// Live deployments on Coolify (each simulator is a standalone app in its own repo).
// A new row starts without `public: true`: only the site's admins see it until the owner asks to publish it.
const simulatorRows: (typeof schema.simulators.$inferInsert)[] = [
  {
    slug: "hv-edu",
    name: "HV-EDU: לוחות מיתוג מתח בינוני",
    description: "לוחות מיתוג SM6 בתלת־ממד: יחידות תפקוד, סימולציית הפעלה עם נעילות, תרגילי נוהל וחידון.",
    url: "https://hv-edu.haviv.pro",
    repo: "elad-haviv/hv-edu",
    level: "professional",
    topics: ["medium-voltage", "switchgear", "safety"],
    tier: "free",
    embeddable: true,
    public: true,
    sortOrder: 1,
  },
  {
    slug: "genset-edu",
    name: "GENSET ACADEMY: גנרטורים",
    description: "גנרטור דיזל בתלת־ממד, חדר גנרטור עם איתור מפגעים, תורת פעולה ובטיחות.",
    url: "https://genset-edu.haviv.pro",
    repo: "elad-haviv/genset-edu",
    level: "technician",
    topics: ["generators", "power-systems", "safety"],
    tier: "free",
    embeddable: true,
    public: true,
    sortOrder: 2,
  },
  {
    slug: "protect-edu",
    name: "הגנה בפני חשמול",
    description: "שבעה מודולים אינטראקטיביים: הארקת הגנה, איפוס, מפסק פחת, שנאי הפרדה, בידוד כפול, SELV/PELV ושוות פוטנציאל.",
    url: "https://protect-edu.haviv.pro",
    repo: "elad-haviv/protect-edu",
    level: "licensing",
    topics: ["protection", "earthing", "regulations"],
    tier: "free",
    embeddable: true,
    public: true,
    sortOrder: 3,
  },
  {
    slug: "agl-edu",
    name: "AGL: תאורת מסלולי המראה",
    description: "קורס שטח אינטראקטיבי על מערכות תאורת שדה תעופה (AGL) לחשמלאים, מהנדסים ומתכננים.",
    url: "https://agl-edu.haviv.pro",
    repo: "elad-haviv/agl-edu",
    level: "professional",
    topics: ["airfield-lighting", "lighting", "series-circuits", "installations"],
    tier: "pro",
    embeddable: true,
    public: true,
    sortOrder: 4,
  },
  {
    slug: "ladder",
    name: "Ladder: תכנות בקרים (PLC)",
    description:
      "כותבים תוכנית לבקר מתוכנת בדיאגרמת סולם או בטקסט מובנה, ומריצים אותה על מתקנים מדומים עם תקלות יזומות. שמונה תרגילים עם בדיקה אוטומטית, מנורה ועד כוכב־משולש ובקרת מפלס. התוכניות נשמרות בדפדפן. לעריכה צריך מחשב; בטלפון אפשר לצפות ולהריץ.",
    url: "https://ladder.haviv.pro",
    repo: "elad-haviv/ladder",
    level: "technician",
    topics: ["control", "plc", "motors"],
    tier: "free",
    embeddable: true,
    public: true,
    sortOrder: 5,
  },
];

/**
 * The airfield-lighting course (agl-edu) as separate simulators, served by this site from content/simulators/agl.
 * Built by apps/web/scripts/sync-agl-simulators.mjs. Pro like the course; not public yet.
 */
const aglSimulators: [slug: string, name: string, description: string][] = [
  ["agl-map", "מפת תאורת שדה תעופה", "בוחרים מערכת תאורה על מפת המסלול ורואים את צבעה, תפקידה והזנתה, מכבים מעגלים ומשנים את זווית הגישה מול ה־PAPI."],
  ["agl-series-circuit", "מעגל תאורה טורי", "משנים דרגת עוצמה, שורפים נורות, חותכים את הכבל ומוסיפים קצרים לאדמה, ורואים מה קורה לזרם, למתח ולאור."],
  ["agl-ccr", "איך עובד וסת זרם קבוע (CCR)", "לוחצים על חלקי הווסת כדי לראות מה כל אחד עושה ואיך הוא מתקלקל, ואז בודקים אם הווסת עומד בעומס שבחרתם."],
  ["agl-light-base-3d", "פנס מסלול מבפנים בתלת־ממד", "מסובבים, חותכים ומפרקים פנס מוגבה ופנס שקוע, ולוחצים על כל חלק כדי לקרוא עליו."],
  ["agl-vault-power", "הזנת חשמל לתאורת מסלול", "עוברים על התרשים החד־קווי של מרכז החשמל, מפילים את הרשת ובודקים אילו מעגלים חוזרים בזמן הנדרש."],
  ["agl-vault-tour", "סיור במרכז החשמל של שדה תעופה", "מסתובבים בתלת־ממד בין הווסתים, הלוחות, הגנרטור וה־UPS, ולוחצים על ציוד כדי לקרוא עליו."],
  ["agl-find-short", "איתור קצר לאדמה במעגל תאורה", "מנתקים ונועלים, מחברים בודק בידוד ומחלקים את המעגל לקטעים עד שמוצאים את הקצר."],
  ["agl-find-open", "איתור נתק במעגל תאורה", "מאריקים קצה אחד של הלולאה, מודדים רציפות לאורך המעגל ומוצאים היכן הוא קטוע."],
  ["agl-lighting-faults", "איתור תקלות בתאורת מסלול", "רואים אילו פנסים כבויים ואילו התראות יש, מודדים, מתקנים ומחזירים את התאורה לפעולה."],
  ["agl-fault-scenarios", "תרחישי איתור תקלות בתאורת מסלול", "בכל תרחיש בוחרים את הצעד הבא, מהקריאה של המגדל ועד החזרת המעגל לשירות, ומקבלים הסבר על כל בחירה."],
  ["agl-fault-charts", "תרשימי איתור תקלות בתאורת מסלול", "בוחרים מערכת ותסמין, ויורדים בתרשים מבדיקה לבדיקה עד לתיקון: וסת, מרכז החשמל ומעגלי השדה."],
  ["agl-ccr-sizing", "חישוב עומס ובחירת וסת", "מזינים גופי תאורה, אורך כבל ורזרבה, ומקבלים את העומס, מתח היציאה והווסת המתאים."],
  ["agl-insulation-trend", "מגמת התנגדות בידוד", "רושמים מדידות בידוד של מעגל לפי תאריך, ורואים את המגמה בסולם לוגריתמי."],
  ["agl-loop-resistance", "בדיקת התנגדות הלולאה", "משווים את ההתנגדות הנמדדת של הלולאה לזו הצפויה לפי הכבל והשנאים."],
  ["agl-curve-lights", "פנסים בעקומה של מסלול הסעה", "מזינים רדיוס וזווית, ומקבלים את מספר הפנסים, המרווח וטבלת סימון לשטח."],
];
simulatorRows.push(
  ...aglSimulators.map(([slug, name, description], i) => ({
    slug,
    name,
    description,
    url: `/sim-app/agl/${slug}.html`,
    repo: "elad-haviv/agl-edu",
    level: "professional",
    topics: ["airfield-lighting", "lighting", "series-circuits"],
    tier: "pro" as const,
    embeddable: true,
    sortOrder: 20 + i,
  })),
);

const productRows: (typeof schema.products.$inferInsert)[] = [
  {
    slug: "license-exam",
    name: "סימולטור בחינות רישוי",
    tagline: "מתכוננים לבחינת הרישוי על שאלות המאגר הרשמי",
    description:
      "סימולציית בחינה של 50 שאלות לפי סוג הרישיון (טכנאי, הנדסאי או מהנדס), תרגול לפי נושא ועיון בכל שאלות המאגר של משרד העבודה.",
    status: "beta",
    featured: true,
    topics: ["regulations", "licensing"],
    sortOrder: 1,
  },
  {
    // Formerly Blue Grid; the slug stays, because waitlist rows and entitlements use it.
    slug: "blue-grid",
    name: "Flow Engine",
    tagline: "משרטטים רשת חשמל, ומפעילים אותה",
    description: "עורך תרשימים חד־קוויים וסימולטור רשת בעברית: מיתוג ותקלות, זרמי קצר ומפל מתח, ומסמכים כמו פקודת מיתוג וכתב כמויות.",
    url: null,
    status: "live",
    featured: true,
    topics: ["power-systems", "grid"],
    sortOrder: 2,
  },
];

const questionRows: (typeof schema.questions.$inferInsert)[] = [
  {
    topic: "ohms-law",
    level: "basics",
    prompt: "נגד של 46Ω מחובר למתח 230V. מה הזרם במעגל?",
    choices: ["0.2A", "5A", "10.6kA", "46A"],
    answerIndex: 1,
    explanation: "לפי חוק אוהם I = V / R = 230 / 46 = 5A.",
  },
  {
    topic: "power",
    level: "basics",
    prompt: "תנור 2kW עובד במתח 230V. מה הזרם בקירוב?",
    choices: ["2.3A", "8.7A", "11.5A", "460A"],
    answerIndex: 1,
    explanation: "I = P / V = 2000 / 230 ≈ 8.7A (עומס התנגדותי, cosφ = 1).",
  },
  {
    topic: "voltage-drop",
    level: "technician",
    prompt: "מה יקרה למפל המתח בכבל אם נכפיל את אורכו ונשאיר את החתך והזרם ללא שינוי?",
    choices: ["יקטן בחצי", "לא ישתנה", "יוכפל", "יגדל פי ארבעה"],
    answerIndex: 2,
    explanation: "ההתנגדות פרופורציונית לאורך, ולכן גם מפל המתח (ΔU = I·R) יוכפל.",
  },
];

await db.insert(schema.simulators).values(simulatorRows).onConflictDoUpdate({
  target: schema.simulators.slug,
  set: {
    name: sql`excluded.name`,
    description: sql`excluded.description`,
    level: sql`excluded.level`,
    topics: sql`excluded.topics`,
    // All four labs send no X-Frame-Options / frame-ancestors, so the hub can embed them.
    embeddable: sql`excluded.embeddable`,
    public: sql`excluded.public`,
    sortOrder: sql`excluded.sort_order`,
  },
});

await db.insert(schema.products).values(productRows).onConflictDoUpdate({
  target: schema.products.slug,
  set: {
    name: sql`excluded.name`,
    tagline: sql`excluded.tagline`,
    description: sql`excluded.description`,
    status: sql`excluded.status`,
    topics: sql`excluded.topics`,
  },
});

const [{ count }] = (await db.execute(sql`select count(*)::int as count from question`)) as unknown as [{ count: number }];
if (count === 0) await db.insert(schema.questions).values(questionRows);

// Demo community content, authored by a seed user.
const [author] = await db
  .insert(schema.users)
  .values({ email: "team@electricademy.local", name: "צוות Electricademy", role: "admin", level: "professional" })
  .onConflictDoUpdate({ target: schema.users.email, set: { name: sql`excluded.name` } })
  .returning();

const existingThreads = await db.select({ id: schema.threads.id }).from(schema.threads).limit(1);
if (author && existingThreads.length === 0) {
  const [welcome] = await db
    .insert(schema.threads)
    .values({
      title: "ברוכים הבאים לקהילת Electricademy ⚡",
      body: "כאן שואלים, עונים ולומדים יחד – מחוק אוהם ועד מערכות הספק. ספרו לנו מה אתם לומדים ולאיזו בחינה אתם מתכוננים!",
      tag: "general",
      authorId: author.id,
    })
    .returning();
  await db.insert(schema.threads).values({
    title: "איך בוחרים חתך כבל למעגל כוח של 32A?",
    body: "שאלה שחוזרת הרבה: מה השיקולים מעבר לטבלת זרם מותר? (שיטת התקנה, טמפרטורה, קיבוץ ומפל מתח)",
    tag: "installations",
    authorId: author.id,
    lessonPath: "basics/circuits/voltage-drop",
  });
  if (welcome) {
    await db.insert(schema.posts).values({
      threadId: welcome.id,
      authorId: author.id,
      body: "טיפ ראשון: התחילו מהמסלול \"יסודות החשמל\" – הוא בנוי בדיוק בשביל מי שמתחיל מאפס.",
    });
  }
}

await client.end();
console.log("Seed complete");
