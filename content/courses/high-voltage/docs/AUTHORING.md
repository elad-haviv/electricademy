# Authoring guide: chapter content files

Each chapter is ONE file: `content/chNN.js` (NN = 01, 02, …). It must pass `node tools/validate.js content/chNN.js`.
Whoever writes a chapter reads this whole file first, then `content/course.js` (config), `content/case.js` (the companion case), the chapter's row in `docs/SYLLABUS.md` and its notes in `docs/BRIEFS.md`.

## 0. This course

- **Course and learners:** "מערכות מתח גבוה: תפעול, מיתוג ובטיחות". Licensed electricians and plant maintenance staff who work next to a consumer's HV switchgear, or prepare for a supervised HV operation course. They know LV work, currents and basic protection. They do not know HV equipment, switching discipline or relay curves. They study on a phone, in short sessions.
- **The learner's chair:** the operator who reads the diagram, carries out an approved written instruction, stops when something does not fit, and reports. Teach what to check, decide, demand and when to stop. The real switching program, protection settings and live work belong to authorised people.
- **Red lines, in every chapter:** no switching sequence offered for use on a real plant; no way around an interlock; no live HV work; never "no voltage" from a lamp or a silent untested tester; no protection settings for field use (the companion plant's settings are marked as fictional); no re-closing after a trip without an investigation; no work on the utility's equipment; no approaching a casualty before disconnection is confirmed; no promise of a licence, exam eligibility or ministry recognition.
- **Sources nobody here has read:** IEC 62271, IEC 60076, IEC 60255, IEC 60422, EN 50110-1, manufacturers' manuals, the ministry's HV course syllabus and exam. They may be named as the relevant standard with what a public page says about them. Do not state their clauses, tables or limits as fact, and do not test them.
- **Authoritative sources:** `../../legislation/*.txt` in this repository (relative to the course folder) hold the official electricity regulations: `licenses.txt`, `live-work.txt`, `hv-cables.txt` and others; quote them only word for word. `/mnt/project-files/hv-course/NOTES.md` lists facts with a VERIFIED / SECONDARY / UNVERIFIED status: obey the status. `/mnt/project-files/hv-course/mahat-hv-extract.txt` and `restricted-procedure.txt` are official ministry documents. Public URLs for `sources`: https://he.wikisource.org (regulations), https://www.gov.il, and pages you opened yourself.
- **Regulation 8, תקנות הבטיחות בעבודה (חשמל), תש״ן-1990** is known through Wikisource and a quotation, not the official gazette. It may carry the `law` tag with the Wikisource source; quote at most a short exact phrase.
- **Lessons from the first review:** a part counts as live until it was tested, shorted and earthed, also in an emergency · never suggest work that brings a hand or tool within `DL` · the operator does not open a live panel to prove a tester · explain every HV term at first use, the reader knows LV only · check every current against motor contribution and tolerances before saying a rating "is enough" · with `J01` open, board C comes back from the generator.
- **Terminology:** מתח גבוה (מ״ג after first mention) · מתח נמוך · מפסק · מנתק · מנתק עומס · מקצר הארקה · מסדר · שדה (a switchgear panel) · פס צבירה · ניתוק (isolation with a visible gap) · החזרה לשירות · היתר עבודה · אחזקה (never תחזוקה) · חיגור (interlock) · בוחן מתח · הוכחת היעדר מתח · חברת החשמל. A licence is חשמלאי־מסוייג, חשמלאי־מהנדס as in the regulations.
- **Voltages and device names** are always in backticks: `` `22 kV` ``, `` `Q1` ``, `` `J03` ``, `` `T1` ``.
- **Requirement tags:** `law` חובה בדין (needs a source) · `std` תקן (needs a source) · `maker` הוראות יצרן · `practice` נוהג מקובל. Unverified intervals and limits (SF6 pressure, HV maintenance intervals, oil limits) are never numbers: write "לפי הוראות היצרן".
- **Chapter frame for equipment chapters (6–11):** what it does in the MV-1 switchgear → how it is built and how to recognise it → what can go wrong and what it looks like → what the operator checks → a decision from the companion plant.

## 1. Rules for every course

1. **No invented facts.** Never invent a law, section number, interval, standard number, statistic, quotation or source. A requirement you cannot verify from a reliable public source is presented as common practice (the weakest tag) or left out, and listed as unverified in your report.
2. **Copyright.** Write everything in your own words. Never copy text from standards, books, articles or websites. An official text may be quoted only if you fetched it yourself, at most one short phrase (under 15 words) in quotation marks with its source id. Otherwise name the document and link to it.
3. **Requirement tags.** Every obligation, interval or rule in a `freq` table carries a tag from `content/course.js`. Tags listed in `tagsNeedSource` must cite a source id that has a URL.
4. **Money and numbers.** Figures are illustrative teaching figures unless sourced; say "להמחשה" once per example. Take numbers from the companion case wherever one is needed, and stay consistent with it.
5. **Language.** Hebrew, gender-neutral (infinitives, plural, or "אפשר/כדאי/יש"). Short active sentences. One consistent term per concept. Say **פרק** and **מקטע**. First mention of an acronym: Hebrew term + acronym + expansion. No emoji, no exclamation marks, no rhetorical questions as headings, no filler ("חשוב לציין", "כידוע").
6. **Ranges** are written "בין 5 ל־10" (not "5-10").
7. Do not address the learner as an expert or a beginner; state things plainly.
8. **Job situations, not definitions.** Hooks, examples, checks and quiz stems start from a situation the learner meets at work.

## 2. File shape

```js
COURSE.chapter({
  id: 7,                       // chapter number
  title: "מערכות חשמל",
  minutes: 75,                 // honest total: lessons + practice + quiz (40–110)
  asOf: "2026-12",             // month the facts were checked
  objectives: [                // 3–4, each a job task starting with an infinitive
    "לתכנן אחזקה מונעת ללוחות חשמל ולגנרטור",
  ],
  caseArtifact: "לוח בדיקות וטיפולים שנתי למערכת החשמל של בית הדקל",   // what the learner produces for the companion case in this chapter
  segments: [ /* 4–6 segments, see §3 */ ],
  practice: [ /* 1 or 2 practices, see §5 */ ],
  quiz: [ /* exactly 20 items, see §6 */ ],
  cards: [ /* exactly 20 flashcards, see §7 */ ],
  glossary: [ { term: "מא״ז", en: "MCB", def: "מפסק אוטומטי זעיר. מגן על המוליכים מפני עומס יתר וקצר." } ],  // 8–15 terms
  sources: [ { id: "S1", title: "…", url: "https://…", note: "what this source supports" } ]  // at least 3, every url https
});
```

Plain JavaScript object literal. Double-quoted strings. No trailing code, no functions, no comments inside strings. Use the Hebrew gershayim ״ and geresh ׳ inside Hebrew abbreviations (ת״י, מז״ח, דק׳), never ASCII quotes inside a string.

## 3. Segments and screens

A segment is 5–8 minutes on a phone. Aim for 5 segments of 5 screens (allowed: 4–6 segments, 4–7 screens). A screen holds ONE idea in 60–110 Hebrew words (hard limits 35–150).

```js
{
  id: "7.2",
  title: "לוחות חשמל והגנות",
  minutes: 7,
  hook: "מפסק ראשי מתחמם שלושה חודשים בלי שאיש יודע. מה היה מגלה אותו בזמן?",   // 1–2 sentences: a field situation or a prediction question
  screens: [ { title: "מה יש בלוח ולמה זה חשוב למנהל", blocks: [ /* blocks */ ] } ],   // 4–7 screens
  summary: ["…", "…", "…"],          // exactly 3 bullets
  tomorrow: "לפתוח את דוח התרמוגרפיה האחרון ולבדוק אילו ממצאים עדיין פתוחים."   // one 10-minute action in the learner's own workplace
}
```

Every segment must contain at least one `check` block and at least one `example` or `callout` of kind `field`.

### Block types

| `t` | fields | notes |
|---|---|---|
| `p` | `x` | paragraph |
| `ul` / `ol` | `items: []` | 2–6 short items |
| `table` | `caption?`, `head: []`, `rows: [[]]` | at most 4 columns, at most 7 rows, short cells |
| `formula` | `f`, `legend` | `f` is Latin/math, shown left-to-right; `legend` explains every symbol in Hebrew |
| `callout` | `kind`, `x`, `title?` | kinds: `def` הגדרה · `field` דוגמה מהשטח · `mistake` טעות נפוצה · `law` מה הדין אומר · `safety` בטיחות · `tip` כלל אצבע (labels can be renamed in content/course.js) |
| `example` | `title`, `steps: []`, `result` | a WORKED example with real numbers, one step per line, then the result |
| `freq` | `rows: [{ task, every, who, tag, src? }]` | requirements table (what, how often, who, source strength); `tag` per rule 3; `src` = source id |
| `check` | `q`, `options: []` (3–4), `answer` (index), `explain`, `wrong?: {"0": "…"}` | ungraded check with immediate feedback; `wrong` explains specific wrong options |

### Inline markup inside any text field

- `**מודגש**` bold (sparingly: key terms only).
- Backticks mark a left-to-right island: `` `MTBF = 1,500 h` ``, `` `3×250A` ``, `` `55°C` ``. Use for formulas, units with Latin letters, codes.
- Amounts in shekels are written `₪420,000` (the engine keeps them left-to-right).
- `[[מונח]]` links a glossary term that exists in this chapter's glossary (exact match).

## 4. The companion case

`content/case.js` describes the course's invented organisation, site, client or project. Use its people, assets, contracts and numbers in hooks, examples, practices and quiz stems. Never contradict it. If you need a fact it lacks, invent a plausible one and list it in your report so it can be merged back.

## 5. Practice types (field `practice`)

Every practice: `type`, `title`, `intro` (2–3 sentences: the job task), `takeaway` (one sentence shown at the end), `minutes`. Choose the type that fits the skill, not the one that is easiest to write.

- **`scenario`** (branching decisions: faults, incidents, negotiations, emergencies):
  ```js
  { type: "scenario", title, intro, minutes: 8, takeaway,
    start: "n1",
    meters: { downtime: 25, cost: 0, risk: 3 },        // starting values of the course's meters (default: downtime minutes, cost ₪, risk 1–5)
    docs: { log: { title: "יומן תקלות", lines: ["12.8 14:05 לחץ גבוה, אופס", "…"] } },   // optional documents an option can reveal
    nodes: {
      n1: { text: "מצב והתלבטות, 2–3 משפטים.", question: "מה ההחלטה הראשונה?",
            options: [
              { label: "לאפס שוב.", effect: { downtime: 40, cost: 0, risk: 1 }, feedback: "מה קרה בעקבות ההחלטה ולמה.", next: "n2" },
              { label: "לפתוח את יומן התקלות.", effect: { downtime: 5 }, feedback: "…", next: "n2", best: true, reveal: "log" } ] },
      end: { end: true, text: "סיכום קצר של סוף האירוע." } },
    debrief: { path: ["ההחלטה המומלצת 1", "…"], lessons: ["לקח 1", "לקח 2", "לקח 3"] } }
  ```
  4–6 decision nodes, 3 options each, exactly one `best: true` per node, every path reaches a node with `end: true`. `effect` values are ADDED to the meters. One tempting wrong move per node, taken from real field mistakes. Poor choices play out with consequences; nothing is "game over". A practice may define its own meters with `meterDefs: [{ id, label, unit? | fmt: "ils" | scale: true }]`.
- **`calc`** (predict, calculate, compare):
  ```js
  { type: "calc", title, intro, minutes: 6, takeaway,
    predict: { q: "לפני שמחשבים: איזו חלופה זולה יותר ב־15 שנה?", options: ["חלופה א׳", "חלופה ב׳"], answer: "a < b ? 0 : 1" },
    inputs: [ { id: "n", label: "תקופת הניתוח", unit: "שנים", min: 2, max: 25, step: 1, value: 15 } ],
    vars: { f: "r == 0 ? n : (1 - Math.pow(1 + r/100, -n)) / (r/100)" },     // optional helper expressions, evaluated in order
    outputs: [ { id: "a", label: "חלופה א׳", expr: "420000 + 203000 * f", fmt: "ils", bar: true } ],   // fmt: ils | num | pct | years | hours
    notes: [ { when: "a < b", text: "משפט הסבר שמופיע כשהתנאי מתקיים." } ] }
  ```
  Expressions are JavaScript over input ids, `vars` and earlier output ids, with `Math`. Keep at most 3 inputs and 4 outputs.
- **`sorter`**: `{ type: "sorter", …, categories: [{ id, label }], items: [{ text, cat, why }] }` (2–4 categories, 8–12 items).
- **`picker`**: `{ type: "picker", …, pick: 6, items: [{ text, correct: true|false, why }] }` (choose the correct ones from 10–16).
- **`matrix`** (rate items on a 5×5 grid and compare with an expert): `{ type: "matrix", …, assets: [{ name, p, c, why }] }` (6–10 items; `p` and `c` are the expert's 1–5 ratings). Axis names default to סבירות × חומרה (risk); change with `pLabel`, `cLabel`, `itemLabel` for any two-factor prioritisation (effort × impact, urgency × importance).
- **`faded`** (worked example that fades): `{ type: "faded", …, steps: [{ text, given?: "הפתרון מוצג", input?: { answer: 1080, tol: 0.02, unit: "שעות" }, hints: ["רמז", "שלב", "פתרון"] }] }`. First steps are `given`, later steps ask for a number (5–8 steps, at least 3 inputs).
- **`board`** (fit tasks into periods under a capacity line): `{ type: "board", …, weeks: 8, capacity: 40, unit: "שעות", tasks: [{ name, hours, from: 1, to: 4 }] }` (8–12 tasks; each may be placed in periods `from`..`to`; a solution with no period above capacity must exist: the validator proves it). Optional `periodLabel` ("שבוע" by default, "חודש" with `weeks: 12` for a yearly calendar).

- **`switching`** (operate a single-line diagram; the engine enforces interlocks, dangers and proof of no voltage). `content/ch14.js` holds the reference example; copy its shape.
  ```js
  { type: "switching", title, intro, minutes, takeaway, height: 505,      // drawing is 360 units wide, `height` tall
    nodes: [ { id: "HV", label: "…", x, y, lx, ly, source?: true, w?: 190 /* busbar */, quiet?: true /* no label */ } ],
    devices: [ { id: "Q1", kind: "cb"|"ds"|"lbs"|"es"|"tx", label, from: "BB", to: "HV" /* es: from only */, x, y, closed?: true, horizontal?: true } ],   // at most 9
    actions: [ { id, label, short, op: "open"|"close"|"rack"|"lock"|"verify"|"test"|"note", target?, ok? } ],   // include plausible wrong actions
    interlocks: [ { action, when: "Q0", text, soft?: true /* "not yet", not counted as a stop */ } ],
    hazards: [ { action, when: "!proved('HV')", text, ask?: "a question shown at the first stop", why } ],
    goal: [ { expr: "earthed('HV') && locked('Q1')", text } ],
    expert: [ { do: actionId, why } ] }
  ```
  Expressions know `live(node) earthed(node) proved(node) locked(dev) racked(dev) done(actionId)` and every device id as true when closed (`Q-AB` is `Q_AB`). Rules are checked in order. The validator plays the expert path through the same rules. After writing, also play three wrong orders with `require("./js/switching.js").make(practice).act(id)` and confirm each unsafe one is stopped.

## 6. Quiz (field `quiz`, exactly 20 items; the learner gets 10 per attempt)

Mix: 6 `recall`, 10 `apply`, 4 `analyze`. Types: at least 10 `single`, 2 `multi`, 2 `order`, 2 `match`, 2 `numeric`, and one scenario group of 2–3 items sharing `group` and `stem`.
Stems are short job situations from the companion case or a plausible one, never "מהי ההגדרה של". Four options for single/multi, equal length, no "כל התשובות" / "אף תשובה", no negative stems. Distractors are real misconceptions or typical calculation errors.

```js
{ id: "7-q01", type: "single", level: "apply", seg: "7.2", q: "…", options: ["", "", "", ""], answer: 2, explain: "למה התשובה נכונה.", wrong: { "0": "למה מסיח זה שגוי", "1": "…", "3": "…" } }
{ id: "7-q02", type: "multi",  level: "apply", seg: "7.3", q: "… (בחרו 2)", options: ["", "", "", ""], answer: [0, 3], explain: "…" }
{ id: "7-q03", type: "order",  level: "apply", seg: "7.4", q: "סדרו את הפעולות מהראשונה לאחרונה.", items: ["ראשונה", "שנייה", "שלישית", "רביעית"], explain: "…" }      // items in the CORRECT order
{ id: "7-q04", type: "match",  level: "recall", seg: "7.1", q: "התאימו כל רכיב לתפקידו.", pairs: [["מא״ז", "הגנה על מוליכים"], ["מפסק מגן", "הגנה מפני זרם דלף"]], explain: "…" }   // 3–5 pairs
{ id: "7-q05", type: "numeric", level: "apply", seg: "7.5", q: "גנרטור פעל {{h}} שעות והיו בו {{k}} תקלות. מה ה־MTBF בשעות?", vars: { h: [4000, 8000, 500], k: [2, 5, 1] }, answer: "h / k", tol: 0.02, unit: "שעות", explain: "…" }   // vars: [min, max, step]; or a fixed number without vars
{ id: "7-q06", type: "single", level: "analyze", group: "g1", stem: "תיאור מצב משותף, 2–4 משפטים.", q: "…", options: […], answer: 1, explain: "…" }
```

`seg` is the segment the item belongs to. Ids are unique (`<chapter>-qNN`).

## 7. Flashcards (field `cards`, exactly 20)

`{ id: "7-c01", kind, front, back, src? }`. Kinds: `term` (at most 8) · `acronym` (meaning + formula) · `number` (an interval or figure; give `src` and the requirement tag in the back) · `whatdo` ("מה עושים?" mini-situation; decision + reason) · `error` ("מצאו את הטעות" in a short document or decision) · `why` (the reason behind a rule). One fact per card; back at most 35 words.

## 8. Report when done

Reply with at most 150 words: counts (segments, screens, quiz, cards), the practice types you built, any fact you could not verify and how you handled it, any companion-case fact you had to invent, and the sources you opened. Do not paste the file.

## 9. Extras for specific chapters

- **Chapter 1 only:** add `diagnostic: [ { q, options: ["", "", "", ""], answer, explain, chapter } ]` with exactly 10 ungraded single-choice items, one per major theme of the course; `chapter` is the chapter that teaches the item.
- **Last chapter only (capstone):** the chapter assembles the artefacts of the earlier chapters into one deliverable for the companion case. Its writer also writes `content/final.js`:
  ```js
  COURSE.final({
    case: { name: "…", intro: "3–5 sentences describing a case the learner has NOT met: what it is, size, age, main features, people, budget." },
    items: [ /* exactly 60 quiz items (finalPool in the config), same shapes as §6, ids "F-q01"…, each with `chapter` instead of `seg`; at least 60% apply/analyze; two scenario groups about this case; no item copied from a chapter quiz */ ]
  });
  ```
  Check it with `node tools/validate-final.js content/final.js`.
