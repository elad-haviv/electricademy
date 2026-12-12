// Lists the Interpretation Committee's decisions on the IEC site and the PDF behind each one.
// The site is a JavaScript app that opens a decision's PDF on click, so this drives a browser.
// Usage: node scrape.cjs <work-dir>   → <work-dir>/iec-items.json (resumable)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = "https://iec-hamaagal.co.il/";
const PAGES = [
  "electrical_protections", "basic_grounding", "generators_installing", "loading_protection_conductors_cables", "conductors_installing",
  "cables_installing", "agricultural_yards", "boards_Installing", "finite_circuits", "medical_facilities", "temporary_facility_construction_sites",
  "uninterruptible_power_supplies", "taharam_facilitie_traffic_lights_low_voltage", "live_electrical_installations_work", "upper_networks",
  "licenses", "others", "electrical_high_rise_building",
];
const OUT = path.join(process.argv[2] ?? ".", "iec-items.json");

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 1000 } });
  const p = await ctx.newPage();
  const res = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, "utf8")) : {};
  for (const u of PAGES) {
    if (res[u]?.done) continue;
    await p.goto(BASE + u, { waitUntil: "networkidle", timeout: 90000 });
    await p.waitForTimeout(2000);
    const lines = (await p.evaluate(() => document.body.innerText)).split("\n").map((s) => s.trim()).filter(Boolean);
    const heading = lines.find((l) => l.includes(">"))?.split(">").pop().trim();
    const items = [...new Set(lines.filter((l) => l !== "Skip to main content" && l !== "ספריית מידע מקצועי" && !l.includes(">") && l !== heading))];
    res[u] = { heading, items: [] };
    for (const t of items) {
      let pdf = null;
      const onReq = (r) => { if (/\.pdf/i.test(r.url())) pdf = r.url(); };
      ctx.on("request", onReq);
      try {
        await p.getByText(t, { exact: true }).first().click({ force: true, timeout: 8000 });
        for (let i = 0; i < 20 && !pdf; i++) await p.waitForTimeout(250);
      } catch {}
      ctx.off("request", onReq);
      for (const pg of ctx.pages()) if (pg !== p) await pg.close();
      if (!p.url().endsWith(u)) { await p.goto(BASE + u, { waitUntil: "networkidle" }); await p.waitForTimeout(1500); }
      res[u].items.push({ title: t, pdf });
    }
    res[u].done = true;
    fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    console.log(u, res[u].items.length, "items,", res[u].items.filter((i) => !i.pdf).length, "without a PDF");
  }
  await b.close();
})();
