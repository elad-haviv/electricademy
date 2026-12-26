import { bridgeEnergy, capacitorCellEnergy } from "@electricademy/calc";

/** The worked example of the article on backup methods. */

const MIN = 60;
const HOUR = 3600;
const DAY = 24 * HOUR;

const EXAMPLE = { kw: 400, efficiency: 0.95 };
/** Assumed cell: 3000 F, 2.7 V, used down to half its voltage. */
const CELL = capacitorCellEnergy({ farads: 3000, ratedVoltage: 2.7, minVoltage: 1.35 });
/** Assumed specific consumption of a medium diesel set near its working load (litres per kWh). */
const LITRES_PER_KWH = 0.27;

const fmt = (v: number) => v.toLocaleString("en-US", { maximumFractionDigits: v < 10 ? 1 : 0 });
const approx = (v: number, step: number) => (Math.round(v / step) * step).toLocaleString("en-US");

/** The words and the numbers of the example, for its table on the page (components/articles/BackupPower.tsx) and for whoever opens it as an ordinary table (edits/open.ts). */
export function backupEnergy() {
  const rows = [
    { text: "15 שניות, עד שהגנרטור מקבל עומס", seconds: 15 },
    { text: "10 דקות, לכיבוי מסודר או לניסיון התנעה נוסף", seconds: 10 * MIN },
    { text: "4 שעות", seconds: 4 * HOUR },
    { text: "24 שעות", seconds: DAY },
  ];
  return {
    title: `כמה אנרגיה צריך לעומס של ${EXAMPLE.kw} kW`,
    head: ["משך", "אנרגיה מהאגירה", "תאי קבל-על", "או סולר"],
    rows: rows.map(({ text, seconds }) => {
      const kwh = bridgeEnergy({ ...EXAMPLE, seconds });
      const litres = ((EXAMPLE.kw * seconds) / HOUR) * LITRES_PER_KWH;
      return [
        text,
        `${fmt(kwh)} kWh`,
        seconds <= 10 * MIN ? `כ-${approx((kwh * 1000) / CELL, 10)}` : "לא מעשי",
        seconds >= HOUR ? `כ-${approx(litres, 10)} ליטר` : "לא רלוונטי",
      ];
    }),
    note: `הנחות לדוגמה: נצילות ממיר ${EXAMPLE.efficiency * 100}%; תא של 3000 F ו-2.7 V שנפרק עד חצי מהמתח, כלומר ${CELL.toFixed(1)} Wh שמישים בתא; צריכת סולר של ${LITRES_PER_KWH} ליטר לכל kWh. בלי רזרבה להזדקנות, לטמפרטורה ולעומק פריקה, ולכן מערכת אמיתית גדולה יותר.`,
  };
}
