import { describe, expect, it } from "vitest";
import { splitMixed } from "./mixedText";

const runs = (text: string) => splitMixed(text).filter((p) => p.ltr).map((p) => p.text);

describe("splitMixed", () => {
  it("keeps a number with its unit together", () => {
    expect(runs("25 mm², כי הוא מספיק לפי ההעמסה")).toEqual(["25 mm²"]);
    expect(runs("גם 50 mm² עומד בהן")).toEqual(["50 mm²"]);
    expect(runs("מפל המתח בו 3.56%. זה מעל 3% שבתקנה")).toEqual(["3.56%", "3%"]);
  });

  it("keeps a whole calculation as one run", () => {
    expect(runs("זרם נקוב ליחידה: 37 / (1.732 · 0.4 · 0.94 · 0.85) = 66.8 A")).toEqual(["37 / (1.732 · 0.4 · 0.94 · 0.85) = 66.8 A"]);
    expect(runs("ולכן 180 · 2 / 2.59 ≈ 139.")).toEqual(["180 · 2 / 2.59 ≈ 139"]);
  });

  it("ends a run at a comma and at the end of a sentence", () => {
    expect(runs("2 יחידות, 37 kW כל אחת, נצילות 0.94, cos φ = 0.85, מקדם ביקוש 0.6")).toEqual(["2", "37 kW", "0.94", "cos φ = 0.85", "0.6"]);
    expect(runs("זה 3 · 90 · 0.8. חסרה הנצילות: 90 kW הוא ההספק על הציר")).toEqual(["3 · 90 · 0.8", "90 kW"]);
    expect(runs("מהרשת נצרך 12.2 kW. 11 kW הוא ההספק על הציר")).toEqual(["12.2 kW", "11 kW"]);
  });

  it("keeps thousands, ratios and ranges in one run", () => {
    expect(runs("הזרם הוא 11,059 A בתחילת הקו")).toEqual(["11,059 A"]);
    expect(runs("משנה זרם 1:20, קנה מידה 1:100")).toEqual(["1:20", "1:100"]);
    expect(runs("משדר 4–20 mA, 0–10 bar")).toEqual(["4–20 mA", "0–10 bar"]);
    expect(runs("דרגות 10, 20")).toEqual(["10", "20"]);
  });

  it("keeps ohms, micro units, minutes of arc and multiplication signs with their number", () => {
    expect(runs("בידוד 62 MΩ, לולאה 47 Ω, זליגה 142 µA")).toEqual(["62 MΩ", "47 Ω", "142 µA"]);
    expect(runs("בין 3°10′ ל-3°30′")).toEqual(["3°10′", "3°30′"]);
    expect(runs("חפירה: 5,000 × 0.4 × 0.45 = 900 m³")).toEqual(["5,000 × 0.4 × 0.45 = 900 m³"]);
  });

  it("keeps the sign of a number, but not the hyphen of a Hebrew prefix", () => {
    expect(runs("דרישה: ±10%")).toEqual(["±10%"]);
    expect(runs("סטייה: -23 / 150 = -15.3%")).toEqual(["-23 / 150 = -15.3%"]);
    expect(runs("ב-12 bar, קומות 5-8")).toEqual(["12 bar", "5-8"]);
  });

  it("leaves a closing bracket with the one that the Hebrew opened", () => {
    expect(runs("מתח (V)")).toEqual(["V"]);
    expect(runs("זרם נקוב (37 kW) 66.8 A")).toEqual(["37 kW", "66.8 A"]);
    expect(runs("(1.2 + 3) / 2")).toEqual(["(1.2 + 3) / 2"]);
  });

  it("returns the text unchanged when joined", () => {
    const text = "ב-2% שהוקצו, K1 צורך 97.8 kW (בערך).";
    expect(splitMixed(text).map((p) => p.text).join("")).toBe(text);
    expect(runs("טקסט בלי מספרים")).toEqual([]);
  });
});
