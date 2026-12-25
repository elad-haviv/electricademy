#!/usr/bin/env node
/**
 * Builds the airfield-lighting simulators (/simulators/agl-*) out of the course they come from, elad-haviv/agl-edu.
 * The course is only read: each simulator is one or two of its lessons, put on a page of their own in
 * content/simulators/agl/, next to a copy of the scripts they use.
 *
 *   node scripts/sync-agl-simulators.mjs ../../../agl-edu
 *
 * Generated: *.html, js/ and agl.css. Do not edit those. What belongs to this site is host.js, host.css, fonts/ and
 * vendor/ (d3), and the SIMS and FIXES below. A fix that no longer matches the course stops the script, so a change
 * there cannot slip past it. Run it again after editing host.js or host.css: it stamps their version into the pages.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const out = path.join(import.meta.dirname, "../../../content/simulators/agl");
const src = path.resolve(process.argv[2] ?? "");
if (!process.argv[2] || !existsSync(path.join(src, "js/faultgame.js"))) throw new Error("usage: sync-agl-simulators.mjs <path to agl-edu>");

/** Corrections to the copy, found when the simulators were reviewed: [file, from, to, how many times]. */
const FIXES = [
  // R60/R15 is the absorption ratio; the polarization index is R10min/R1min (IEEE 43)
  ["js/faultgame.js", '" · PI " +', '" · R60/R15 " +', 1],
  ["js/faultgame.js", "· PI ${iso(", "· R60/R15 ${iso(", 1],
  ["js/faultgame.js", "to get the polarization index.", "to get the absorption ratio (R60/R15).", 1],
  ["js/he.js", '"Hold a test for 60 s to get the polarization index.": "החזיקו בדיקה 60 שניות כדי לקבל את מקדם הקיטוב."', '"Hold a test for 60 s to get the absorption ratio (R60/R15).": "החזיקו בדיקה 60 שניות כדי לקבל את יחס הספיגה (R60/R15)."', 1],
  ["index.html", "to get the polarization index. Healthy insulation keeps rising (PI about 2)", "to get the absorption ratio, R60/R15. Healthy insulation keeps rising (a ratio of about 2)", 1],
  ["js/he-static.js", "to get the polarization index. Healthy insulation keeps rising (PI about 2)", "to get the absorption ratio, R60/R15. Healthy insulation keeps rising (a ratio of about 2)", 1],
  ["js/he-static.js", "את מקדם הקיטוב (PI). בידוד תקין ממשיך לעלות (PI של כ־2)", "את יחס הספיגה, R60/R15. בידוד תקין ממשיך לעלות (יחס של כ־2)", 1],
  // a cold tungsten filament has a small fraction of its hot resistance
  ["js/faultgame.js", "? 1.21 : 1.38", "? 0.27 : 0.3", 1],
  ["index.html", "the lamp side reads about 1.4 Ω, the transformer secondary about 0.3 Ω. Far less means shorted turns.", "a good lamp reads about 0.3 Ω when it is cold (much more when hot), and the transformer secondary about 0.3 Ω. A secondary that reads far less has shorted turns.", 1],
  ["js/he-static.js", "the lamp side reads about 1.4 Ω, the transformer secondary about 0.3 Ω. Far less means shorted turns.", "a good lamp reads about 0.3 Ω when it is cold (much more when hot), and the transformer secondary about 0.3 Ω. A secondary that reads far less has shorted turns.", 1],
  ["js/he-static.js", "צד הנורה מראה כ־1.4 Ω, משני השנאי כ־0.3 Ω. הרבה פחות פירושו כריכות מקוצרות.", "נורה תקינה מראה כ־0.3 Ω כשהיא קרה (והרבה יותר כשהיא חמה), ומשני השנאי כ־0.3 Ω. משני שמראה הרבה פחות סובל מכריכות מקוצרות.", 1],
  // the note on the model gave another efficiency than the model uses
  ["index.html", "through transformers of 85 % efficiency", "through transformers, at an efficiency of 88 % for halogen and 75 % for LED", 1],
  ["js/he-static.js", "through transformers of 85 % efficiency", "through transformers, at an efficiency of 88 % for halogen and 75 % for LED", 1],
  ["js/he-static.js", "דרך שנאים בנצילות של 85 %", "דרך שנאים, בנצילות של 88 % בהלוגן ו־75 % ב־LED", 1],
  // centreline lights alternate between the circuits in pairs: with single lights, the 900-300 m stretch, where red and
  // white alternate, lost all of one colour with one circuit and gave the pilot a false distance to go
  // (ICAO Doc 9157 Part 5, 6.3.4: the arrangement of figure 6-4 (a), which keeps the colour coding)
  ["js/airfield.js", 'light("rcl", X0 + d * K, CY, c, { circ: i % 2 ?', 'light("rcl", X0 + d * K, CY, c, { circ: (i >> 1) % 2 ?', 1],
  // the location sign stands outboard of the runway designation sign
  ["js/airfield.js", 'el("rect", { x: sx, y: 286, width: 14', 'el("rect", { x: sx + 33, y: 286, width: 14', 1],
  ["js/airfield.js", "const t1 = el(\"text\", { x: sx + 7,", "const t1 = el(\"text\", { x: sx + 40,", 1],
  ["js/airfield.js", 'el("rect", { x: sx + 15, y: 286, width: 32', 'el("rect", { x: sx, y: 286, width: 32', 1],
  ["js/airfield.js", "const t2 = el(\"text\", { x: sx + 31,", "const t2 = el(\"text\", { x: sx + 16,", 1],
  // wording
  ["js/vault-data.js", "מתנעי נחשולים", "מגיני נחשולים", 1],
  ["js/he.js", "מעגלים משולבים", "מעגלים שזורים", 2],
  ["js/he-static.js", '"מעגלים משולבים"', '"מעגלים שזורים"', 1],
  ["js/he-static.js", "כל פנס שני כבוי בשוליים משולבים הוא מעגל שלם אחד.", "כשכל פנס שני כבוי בשוליים שמוזנים משני מעגלים שזורים, מעגל שלם אחד כבוי.", 1],
  ["js/he-static.js", "מעגלים משולבים יכולים להיות מוזנים", "מעגלים שזורים יכולים להיות מוזנים", 1],
  // drawings with buttons in them: "img" would hide the buttons from a screen reader
  ["js/circuit.js", 'viewBox: "0 0 800 360", role: "img"', 'viewBox: "0 0 800 360", role: "group"', 1],
  ["js/vault.js", 'class="sld" role="img"', 'class="sld" role="group"', 1],
  ["js/vault.js", 'class="plan" role="img"', 'class="plan" role="group"', 1],
  // tells host.js that the circuit is back in service
  ["js/faultgame.js", "  function finish() {\n    st.done = true;", '  function finish() {\n    st.done = true;\n    document.dispatchEvent(new CustomEvent("agl:done", { detail: { diff: st.diff } }));', 1],
];

/** Shown on the pages where the learner works on a circuit after locking it out. Current first, with a clamp meter: a
 * voltage detector alone can miss a live series circuit (FAA AC 150/5340-26C, 2.2.4, 2.4.1 and 4.1.6). */
const PROVE_DEAD = [
  "<strong>In the field, prove it dead.</strong> After you isolate and lock out, first check with a true-RMS clamp meter that no current flows in the cable. A voltage detector alone is not enough: near the middle of a series loop it may show nothing while current still flows. Zero current is not enough either: a broken loop carries no current, but can still hold thousands of volts. So then test for absence of voltage with a detector rated for the circuit's voltage. Check both instruments on a known live circuit before and after. Discharge and earth the cable by the site's procedure, and only then open a connector or touch a conductor. This simulator does not ask you to do these steps.",
  "<strong>בשטח מוודאים שהמעגל מת.</strong> אחרי ניתוק ונעילה, בודקים קודם במד זרם צבת (True RMS) שלא זורם זרם בכבל. גלאי מתח לבדו לא מספיק: באזור אמצע הלולאה הטורית הוא עלול לא להראות דבר, גם כשעדיין זורם זרם. גם אפס זרם לא מספיק: במעגל עם נתק לא זורם זרם, אבל עלול להיות בו מתח של אלפי וולט. לכן בודקים אחר כך היעדר מתח בגלאי שמתאים למתח המעגל. את שני המכשירים בודקים על מעגל חי ידוע, לפני המדידה ואחריה. פורקים ומאריקים את הכבל לפי הנוהל באתר, ורק אז פותחים מחבר או נוגעים במוליך. הסימולטור לא דורש מכם את הצעדים האלה.",
];
const LOOP = ["The circuit is one loop: it leaves the constant current regulator (CCR), passes through every light base and returns to it.", "המעגל הוא לולאה אחת: היא יוצאת מווסת הזרם הקבוע (CCR), עוברת בכל בסיסי הפנסים וחוזרת אליו."];
const LEVELS = { easy: "הרמה הקלה", medium: "הרמה הבינונית", hard: "הרמה הקשה" };

/** lessons: the module and the number of the lesson in it. stubs: elements a script expects from lessons that are not here. */
const SIMS = [
  { slug: "agl-map", name: ["Airfield lighting map", "מפת תאורת שדה תעופה"], lessons: ["B1"], js: ["airfield"], init: ["Airfield"],
    intro: ["CAT I and CAT II/III are approach categories: the higher the category, the lower the visibility a landing is allowed in, and the more lighting it needs. ALCMS is the lighting control and monitoring system.", "CAT I ו־CAT II/III הן קטגוריות של גישה לנחיתה: ככל שהקטגוריה גבוהה יותר, מותר לנחות בראות נמוכה יותר ונדרשת יותר תאורה. ALCMS היא מערכת השליטה והניטור של התאורה."] },
  { slug: "agl-series-circuit", name: ["Series lighting circuit", "מעגל תאורה טורי"], lessons: ["C1"], js: ["circuit"], init: ["Circuit"],
    intro: ["Runway lights are connected in series, each through its own isolation transformer. A constant current regulator (CCR) holds the same current through the whole loop.", "פנסי המסלול מחוברים בטור, וכל פנס מוזן דרך שנאי בידוד משלו. וסת זרם קבוע (CCR) שומר על אותו זרם בכל הלולאה."] },
  { slug: "agl-ccr", name: ["How a constant current regulator works", "איך עובד וסת זרם קבוע (CCR)"], lessons: ["D2"], js: ["ccr"], init: ["CCRHow"],
    intro: ["The constant current regulator (CCR) feeds the series circuit of lights and holds the current steady while the load changes. ALCMS is the lighting control and monitoring system.", "וסת הזרם הקבוע (CCR) מזין את מעגל הפנסים הטורי ושומר על זרם קבוע גם כשהעומס משתנה. ALCMS היא מערכת השליטה והניטור של התאורה."] },
  { slug: "agl-light-base-3d", name: ["Inside a runway light, in 3D", "פנס מסלול מבפנים בתלת־ממד"], lessons: ["E1", "E2"], d3: true, js: ["detail-data", "detail3d"], init: ["Detail3D"],
    intro: ["L-867, L-830 and similar codes are FAA equipment types. The counterpoise is a bare copper conductor that protects the cables from lightning.", "L-867, L-830 וקודים דומים הם סוגי ציוד לפי תקני ה־FAA. ה־counterpoise הוא מוליך נחושת חשוף שמגן על הכבלים מפני ברקים."] },
  { slug: "agl-vault-power", name: ["Power supply for runway lighting", "הזנת חשמל לתאורת מסלול"], lessons: ["F1", "F2"], js: ["vault-data", "vault"], init: ["Vault"], stubs: ["vault-plan", "vault-plan-info", "vault-plan-list"],
    intro: ["The vault feeds the constant current regulators (CCRs), and each one feeds a circuit of lights. In low visibility, some circuits must be back within one second.", "מרכז החשמל מזין את וסתי הזרם (CCR), וכל וסת מזין מעגל פנסים אחד. בראות נמוכה חלק מהמעגלים חייבים לחזור בתוך שנייה."] },
  { slug: "agl-vault-tour", name: ["Tour of an airfield lighting vault", "סיור במרכז החשמל של שדה תעופה"], lessons: ["F4", "F3"], d3: true, js: ["detail-data", "vault-data", "detail3d", "vault", "vault3d"], init: ["Vault", "Vault3D"],
    stubs: ["vault-sld", "vault-sld-info", "vault-sim", "vault-sim-table", "vault-sim-status", "vault-fail", "vault-cat", "vault-nobreak", "vault-gen", "vault-gen-label"],
    intro: ["This is a typical example building, not a real site. CCR is a constant current regulator, and ALCMS is the lighting control system.", "זה מבנה טיפוסי לדוגמה, לא מתקן קיים. CCR הוא וסת זרם קבוע, ו־ALCMS היא מערכת השליטה בתאורה."] },
  { slug: "agl-find-short", name: ["Find the short to earth", "איתור קצר לאדמה במעגל תאורה"], lessons: ["J3"], js: ["faultgame"], init: ["FaultGame"], safety: true, intro: LOOP },
  { slug: "agl-find-open", name: ["Find the open circuit", "איתור נתק במעגל תאורה"], lessons: ["J4"], js: ["faultgame"], init: ["FaultGame"], safety: true, intro: LOOP },
  { slug: "agl-lighting-faults", name: ["Runway lighting faults", "איתור תקלות בתאורת מסלול"], lessons: ["J5"], js: ["faultgame"], init: ["FaultGame"], safety: true,
    intro: ["Each light is fed through an isolation transformer on one series loop. It is best to do the two simulators on finding a short and an open circuit first.", "כל פנס מוזן דרך שנאי בידוד בלולאה טורית אחת. מומלץ להתחיל בסימולטורים לאיתור קצר ולאיתור נתק."] },
];
const COMMON = ["data", "he", "he-static", "i18n"];

const files = new Map();
const read = (f) => {
  if (!files.has(f)) files.set(f, readFileSync(path.join(src, f), "utf8"));
  return files.get(f);
};
for (const [file, from, to, times] of FIXES) {
  const found = read(file).split(from).length - 1;
  if (found !== times) throw new Error(`${file}: expected ${times} × "${from.slice(0, 60)}", found ${found}. The course changed: check the fix.`);
  files.set(file, read(file).replaceAll(from, () => to));
}

rmSync(path.join(out, "js"), { recursive: true, force: true });
mkdirSync(path.join(out, "js"), { recursive: true });
const note = "Generated from elad-haviv/agl-edu by apps/web/scripts/sync-agl-simulators.mjs. Do not edit.";
writeFileSync(path.join(out, "agl.css"), `/* ${note} */\n${read("css/agl.css")}`);
for (const js of new Set(SIMS.flatMap((s) => [...COMMON, ...s.js]))) writeFileSync(path.join(out, "js", `${js}.js`), `/* ${note} */\n${read(`js/${js}.js`)}`);

const stamped = (f) => `${f}?v=${createHash("sha1").update(readFileSync(path.join(out, f))).digest("hex").slice(0, 10)}`;
const html = read("index.html");
function lesson(code) {
  const section = html.match(new RegExp(`<section class="module"[^>]*data-code="${code[0]}"[^>]*>[\\s\\S]*?</section>`))?.[0];
  const found = section?.match(/<article class="lesson"[\s\S]*?<\/article>/g)?.[code[1] - 1];
  if (!found) throw new Error(`no lesson ${code}`);
  if (/href="#/.test(found)) throw new Error(`lesson ${code} links to another lesson`);
  return found;
}

for (const sim of SIMS) {
  let body = sim.lessons.map(lesson).join("\n\n      ");
  // a lesson from the middle of a module starts at h3: say that it is the second level here
  if (!body.includes("<h2")) body = body.replaceAll("<h3>", '<h3 aria-level="2">').replaceAll("<h4>", '<h4 aria-level="3">');
  const scripts = [...(sim.d3 ? ["vendor/d3.min.js"] : []), ...[...COMMON, ...sim.js].map((j) => `js/${j}.js`)];
  const text = [sim.name, sim.intro, ["Back to the simulators", "חזרה לסימולטורים"], ...(sim.safety ? [PROVE_DEAD, ["SAFETY", "בטיחות"]] : [])];
  const cfg = { slug: sim.slug, init: sim.init, text, levels: LEVELS };
  writeFileSync(
    path.join(out, `${sim.slug}.html`),
    `<!doctype html>
<!-- ${note} -->
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${sim.name[1]} | Electricademy</title>
<link rel="stylesheet" href="${stamped("fonts/fonts.css")}">
<link rel="stylesheet" href="${stamped("agl.css")}">
<link rel="stylesheet" href="${stamped("host.css")}">
<script src="${stamped("host.js")}"></script>
</head>
<body>
<main class="sim-page" id="main">
      <div class="sim-top">
        <a class="sim-back" href="/simulators">Back to the simulators</a>
        <h1>${sim.name[0]}</h1>
        <div class="seg lang" id="lang-seg" role="group" aria-label="Language / שפה">
          <button type="button" data-lang="en" lang="en" aria-pressed="false">English</button>
          <button type="button" data-lang="he" lang="he" dir="rtl" aria-pressed="true">עברית</button>
        </div>
      </div>
      <p class="sim-intro">${sim.intro[0]}</p>
${sim.safety ? `      <div class="callout danger"><span class="sign"><span class="mand">SAFETY</span></span><div><p>${PROVE_DEAD[0]}</p></div></div>\n` : ""}      ${body}
${sim.stubs ? `      <div hidden>${sim.stubs.map((id) => (id === "vault-gen" ? `<input type="range" id="${id}" min="5" max="20" value="10">` : id === "vault-sim-table" ? `<table id="${id}"></table>` : `<div id="${id}"></div>`)).join("")}</div>\n` : ""}</main>
${scripts.map((s) => `<script src="${stamped(s)}"></script>`).join("\n")}
<script>AGL_HOST.start(${JSON.stringify(cfg).replaceAll("<", "\\u003c")});</script>
</body>
</html>
`,
  );
}
console.log(`built ${SIMS.length} simulators:`, SIMS.map((s) => s.slug).join(", "));
