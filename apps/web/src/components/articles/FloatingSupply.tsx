import { bodyCurrent, firstFaultCurrent } from "@/lib/floatingSupply";
import { Drawing, En, He } from "../final-project/Diagrams";

const line = "stroke-slate-700 dark:stroke-slate-300";
const red = "stroke-rose-700 dark:stroke-rose-400";
const redInk = "fill-rose-800 dark:fill-rose-300";
const green = "stroke-emerald-700 dark:stroke-emerald-400";
const greenInk = "fill-emerald-800 dark:fill-emerald-300";

/** The way back that the capacitance gives to the current of someone who touches a phase. */
export function FloatingSupplyPath() {
  const phases = [
    { name: "L1", y: 60, cap: 130 },
    { name: "L2", y: 90, cap: 170 },
    { name: "L3", y: 120, cap: 210 },
  ];
  return (
    <Drawing
      title="המעגל שנסגר בלי הארקת שיטה"
      width={360}
      height={262}
      label="מקור תלת-מופעי בלי הארקת שיטה מזין שלושה מופעים. בין כל מופע לגוף המתקן יש קבל. אדם נוגע במופע L1 ובגוף המתקן. הזרם יוצא מהמקור, עובר ב-L1 ובגוף האדם אל גוף המתקן, וחוזר דרך הקבלים של L2 ו-L3 אל המקור."
      note="באדום: הדרך של הזרם דרך האדם. הקבלים מייצגים את קבלי המסננים ואת הקיבוליות של הכבלים."
    >
      <rect x="14" y="44" width="48" height="92" rx="6" className={`fill-slate-100 dark:fill-slate-800 ${line}`} strokeWidth="2" />
      <He x={38} y={86} bold size={12}>המקור</He>
      <He x={38} y={104} size={11}>לא מוארק</He>
      {phases.map((p, i) => (
        <g key={p.name}>
          <path d={`M62 ${p.y} H${i === 0 ? 292 : 262}`} className={`fill-none ${line}`} strokeWidth="2" />
          <path d={`M62 ${p.y} H${i === 0 ? 292 : p.cap}`} className={`fill-none ${red}`} strokeWidth="3" />
          <En x={76} y={p.y - 6} size={12}>{p.name}</En>
          <path d={`M${p.cap} ${p.y} V160 M${p.cap} 168 V212`} className={`fill-none ${i === 0 ? line : red}`} strokeWidth={i === 0 ? 2 : 3} />
          <path d={`M${p.cap - 11} 160 H${p.cap + 11} M${p.cap - 11} 168 H${p.cap + 11}`} className={line} strokeWidth="3" />
          <circle cx={p.cap} cy={p.y} r="3" className="fill-slate-700 dark:fill-slate-300" />
        </g>
      ))}
      <En x={234} y={169} size={13}>C</En>
      <g className={`fill-none ${red}`} strokeWidth="3">
        <circle cx="312" cy="82" r="10" />
        <path d="M292 60 L298 104 L312 104 M312 92 V160 M312 160 L300 210 M312 160 L324 210" strokeLinejoin="round" />
      </g>
      <He x={312} y={48} bold size={12} className={redInk}>האדם</He>
      <path d="M100 214 H345" className={green} strokeWidth="5" />
      <path d="M170 210 H306" className={red} strokeWidth="2" />
      <He x={222} y={238} bold size={12} className={greenInk}>גוף המתקן ומוליך ההגנה</He>
    </Drawing>
  );
}

/** Current against capacitance, computed when the page is rendered. */
export function FloatingSupplyTable() {
  return (
    <div role="group" aria-label="זרם לפי קיבוליות" tabIndex={0} className="my-6 overflow-x-auto">
      <table>
        <thead>
          <tr>
            <th>קיבוליות לכל מופע</th>
            <th>זרם בחיבור ישיר של מופע לגוף המתקן</th>
            <th>זרם דרך אדם</th>
          </tr>
        </thead>
        <tbody>
          {[0.02, 0.05, 0.1, 0.14, 0.5, 1, 2].map((c) => (
            <tr key={c}>
              <td><bdi dir="ltr">{c} µF</bdi></td>
              <td><bdi dir="ltr">{Math.round(firstFaultCurrent(c))} mA</bdi></td>
              <td><bdi dir="ltr">{Math.round(bodyCurrent(c))} mA</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
