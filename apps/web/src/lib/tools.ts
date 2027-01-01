import { Cable, DraftingCompass, ShieldCheck, SlidersHorizontal, TrendingDown, Zap, type LucideIcon } from "lucide-react";
/** Catalog of calculation tools, grouped by category. Order here is display order. */

export type ToolSlug = "cable-selection" | "voltage-drop" | "transformer-short-circuit" | "trip-curve";

export interface ToolEntry {
  slug: ToolSlug;
  title: string;
  description: string;
  icon: LucideIcon;
  tier: "free" | "pro";
}

export interface ToolCategory {
  slug: string;
  title: string;
  description: string;
  icon: LucideIcon;
  tools: ToolEntry[];
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  {
    slug: "design",
    title: "תכנון",
    description: "כלים לתכנון מתקני חשמל: בחירת כבלים, מפלי מתח וזרמי קצר.",
    icon: DraftingCompass,
    tools: [
      {
        slug: "cable-selection",
        title: "בחירת כבלים לפי שיטות התקנה",
        description: "בחירת חתך כבל נחושת או אלומיניום ובחירת מבטח, לפי שיטת ההתקנה בחוק החשמל (תקנות 2014) או בתקן IEC, כולל מקדמי תיקון ומפל מתח.",
        icon: Cable,
        tier: "free",
      },
      {
        slug: "voltage-drop",
        title: "חישוב מפלי מתח",
        description: "מפל המתח בקו חד־פאזי או תלת־פאזי לפי חתך, אורך, זרם ומקדם הספק.",
        icon: TrendingDown,
        tier: "free",
      },
      {
        slug: "transformer-short-circuit",
        title: "זרם קצר בשנאי",
        description: "זרם הקצר הסימטרי בהדקי המשני של שנאי לפי ההספק, המתח ומתח הקצר (uk).",
        icon: Zap,
        tier: "pro",
      },
    ],
  },
  {
    slug: "protection",
    title: "הגנות",
    description: "כלים להבנה ולכיול של מפסקים והגנות.",
    icon: ShieldCheck,
    tools: [
      {
        slug: "trip-curve",
        title: "אופיין זרם־זמן של מפסק אלקטרוני",
        description: "מסובבים את החוגות של L, S, I ו־G ורואים איך האופיין זז, כולל סבולות, I²t וזמן הניתוק בכל זרם.",
        icon: SlidersHorizontal,
        tier: "free",
      },
    ],
  },
];

export function getTool(slug: string): { tool: ToolEntry; category: ToolCategory } | undefined {
  for (const category of TOOL_CATEGORIES) {
    const tool = category.tools.find((t) => t.slug === slug);
    if (tool) return { tool, category };
  }
  return undefined;
}
