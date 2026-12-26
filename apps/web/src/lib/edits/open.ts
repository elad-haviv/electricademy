import type { MdxJsxFlowElement } from "mdast-util-mdx-jsx";
import { resistivityAt } from "@electricademy/calc";
import { AGL_IMAGES, type AglImage } from "@/components/airfield/images";
import { num } from "@/components/final-project/format";
import { backupEnergy } from "../backupEnergy";
import { bodyCurrent, firstFaultCurrent } from "../floatingSupply";
import { parseBlock, type DocNode } from "./mdx";

/**
 * Pictures and tables of the site that are components, as ordinary content: a picture from the library with its text
 * under it, or a table. The owner opens one in the visual editor, and from then on it is theirs to change.
 */
export interface Opened {
  blocks: DocNode[];
  /** Its numbers are worked out by the site, and stay as they are once it is opened. */
  computed: boolean;
}

const text = (value: string, ...marks: NonNullable<DocNode["marks"]>): DocNode => ({ type: "text", text: value, ...(marks.length && { marks }) });
const link = (value: string, href: string) => text(value, { type: "link", attrs: { href } });
const p = (...content: (string | DocNode)[]): DocNode => ({ type: "paragraph", content: content.filter((c) => c !== "").map((c) => (typeof c === "string" ? text(c) : c)) });
const bold = (value: string) => p(text(value, { type: "bold" }));
const list = (items: string[], start?: number): DocNode => ({
  type: start === undefined ? "bulletList" : "orderedList",
  ...(start !== undefined && { attrs: { start } }),
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const picture = (src: string, alt: string, caption = "", width = "full"): DocNode => ({ type: "media", attrs: { src, kind: "image", alt, caption, width } });
const table = (rows: string[][], options = "headerRow"): DocNode => ({
  type: "table",
  attrs: { options, widths: "" },
  content: rows.map((row) => ({ type: "tableRow", content: row.map((cell) => ({ type: "tableCell", content: [p(cell)] })) })),
});

const OPEN: Record<string, (attr: (name: string) => unknown) => Opened | null> = {
  AglPhoto: (attr) => {
    const name = attr("name") as AglImage;
    const image = AGL_IMAGES[name];
    if (!image) return null;
    const only = attr("only");
    const pins = image.pins.map((pin, i) => ({ pin, n: i + 1 })).filter(({ n }) => !Array.isArray(only) || only.includes(n));
    // the numbers are drawn on the picture, so a list that skips one has to say them
    const running = pins.every(({ n }, i) => n === pins[0]!.n + i);
    const note = "הדמיה תלת־ממדית, לא תמונה מהשטח ולא בקנה מידה.";
    const caption = attr("caption");
    return {
      computed: false,
      blocks: [
        picture(`/images/airfield/${name}.webp`, image.alt, typeof caption === "string" ? `${caption} ${note}` : note),
        ...(pins.length ? [running ? list(pins.map((x) => x.pin), pins[0]!.n) : list(pins.map((x) => `מספר ${x.n}: ${x.pin}`))] : []),
      ],
    };
  },
  FloatingSupplyPath: () => ({
    computed: false,
    blocks: [
      picture(
        "/images/articles/floating-supply-path.webp",
        "שנאי שאינו מחובר לאדמה מזין שלושה מופעים, L1, L2 ו-L3. בין כל מופע לגוף המתקן מצויר סמל של קבל, שמייצג את הקיבוליות ביניהם. אדם שעומד על גוף המתקן נוגע ב-L1. קו אדום מראה את הזרם: מהשנאי ב-L1 אל היד, דרך הגוף אל הרגליים, לאורך גוף המתקן, ודרך הקיבוליות של L2 ו-L3 בחזרה אל השנאי.",
      ),
      bold("המעגל שנסגר בלי הארקת שיטה"),
      list(
        [
          "הזרם יוצא מהשנאי ומגיע דרך L1 אל היד.",
          "הוא עובר בגוף האדם, מהיד אל הרגליים.",
          "הוא ממשיך בגוף המתכתי של המתקן, הפס הירוק.",
          "הוא חוזר אל השנאי דרך הקיבוליות שבין L2 ו־L3 לאדמה.",
        ],
        1,
      ),
      p(
        "ה־X מתחת לשנאי מסמן שאין הארקת שיטה. הקבלים במסגרת הצהובה הם סמל, ולא רכיבים שמישהו חיבר שם: כל אחד מהם מייצג את כל הקיבוליות שבין מופע אחד לאדמה ולגוף המתקן, של הכבלים, של הציוד ושל המסננים. הסמל האפור שייך ל־L1, המופע שבו נוגעים, ולכן הזרם שחוזר מהאדם אינו עובר בו.",
      ),
    ],
  }),
  InsulationMonitorPhoto: () => ({
    computed: false,
    blocks: [
      picture(
        "/images/articles/insulation-monitor-hakel.webp",
        "משגוח בידוד בלוח חשמל, ועליו נורה ירוקה דולקת. הכיתוב באנגלית: Insulation Monitoring Device, HIG99, Green on, IMD connected to the IT network.",
        "",
        "small",
      ),
      p(text("משגוח בידוד בלוח.", { type: "bold" }), " הנורה הירוקה אומרת, לפי הכיתוב שלידה, שהמשגוח מחובר לרשת הצפה. היא אינה אומרת שמותר לגעת במופע."),
      // the licence requires the credit and the links
      p(
        "צילום: ",
        link("Mattesák, Wikimedia Commons", "https://commons.wikimedia.org/wiki/File:IMD_hakel.jpg"),
        ", ברישיון ",
        link("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
        ". התמונה הוקטנה.",
      ),
    ],
  }),
  FloatingSupplyTable: () => ({
    computed: true,
    blocks: [
      table([
        ["קיבוליות לכל מופע", "זרם בחיבור ישיר של מופע לגוף המתקן", "זרם דרך אדם"],
        ...[0.02, 0.05, 0.1, 0.14, 0.5, 1, 2].map((c) => [`${c} µF`, `${Math.round(firstFaultCurrent(c))} mA`, `${Math.round(bodyCurrent(c))} mA`]),
      ]),
    ],
  }),
  BackupEnergyExample: () => {
    const { title, head, rows, note } = backupEnergy();
    return { computed: true, blocks: [bold(title), table([head, ...rows], "headerRow headerCol"), p(note)] };
  },
  ResistivityTable: () => ({
    computed: true,
    blocks: [
      bold("ההתנגדות הסגולית בטמפרטורה המרבית של הבידוד, Ω·mm²/m"),
      table(
        [
          ["מוליך", "ב-20°C", "בידוד 70°C", "בידוד 90°C"],
          ...([["נחושת", "copper"], ["אלומיניום", "aluminium"]] as const).map(([name, material]) => [name, ...[20, 70, 90].map((t) => num(resistivityAt(material, t), 4))]),
        ],
        "headerRow headerCol",
      ),
      p("ההתנגדות לקילומטר: ", { type: "mathInline", attrs: { tex: "R=\\frac{\\rho}{S}\\cdot 1000" } }, ", כאשר ", { type: "mathInline", attrs: { tex: "S" } }, " הוא החתך ב-mm²."),
    ],
  }),
};

/** What a locked block is made of, or null when nothing ordinary says the same. */
export function openPiece(source: string): Opened | null {
  const node = parseBlock(source);
  if (node?.type !== "mdxJsxFlowElement") return null;
  const values = new Map<string, unknown>();
  for (const a of (node as MdxJsxFlowElement).attributes) {
    if (a.type !== "mdxJsxAttribute") return null;
    try {
      values.set(a.name, typeof a.value === "string" ? a.value : JSON.parse(a.value?.value ?? "null"));
    } catch {
      return null;
    }
  }
  return OPEN[node.name ?? ""]?.((name) => values.get(name)) ?? null;
}
