/* ספר המתקן · technical diagrams drawn as inline SVG. Colours follow the theme through CSS classes (see .fig in app.css). */
(function () {
  "use strict";
  var C = window.COURSE;
  var W = 640;
  function esc(s) { return C.esc(s); }
  /* multi-line centred text; lines split on \n */
  function T(x, y, s, o) {
    o = o || {};
    var lines = String(s).split("\n"), lh = o.lh || (o.size || 14) * 1.25, y0 = y - (lines.length - 1) * lh / 2;
    return '<text x="' + x + '" y="' + y0 + '" class="' + (o.cls || "ft") + '" font-size="' + (o.size || 14) + '" text-anchor="' + ({ start: "end", end: "start" }[o.anchor] || "middle") + '" dominant-baseline="middle"' + (o.weight ? ' font-weight="' + o.weight + '"' : "") + ">" +
      lines.map(function (l, i) { return '<tspan x="' + x + '" dy="' + (i ? lh : 0) + '">' + esc(l) + "</tspan>"; }).join("") + "</text>";
  }
  function R(x, y, w, h, cls, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx == null ? 4 : rx) + '" class="' + (cls || "fb") + '"/>'; }
  function box(x, y, w, h, label, cls, o) { o = o || {}; return R(x, y, w, h, cls) + T(x + w / 2, y + h / 2, label, { size: o.size || 14, weight: o.weight || 600, cls: o.tcls || (cls === "fd" ? "ftw" : "ft") }); }
  function A(x1, y1, x2, y2, cls) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (cls || "fl") + '" marker-end="url(#ah)"/>'; }
  function L(x1, y1, x2, y2, cls) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="' + (cls || "fl") + '"/>'; }
  function P(d, cls) { return '<path d="' + d + '" class="' + (cls || "fl") + '" fill="none"/>'; }
  function svg(h, body, label) {
    return '<svg viewBox="0 0 ' + W + " " + h + '" role="img" aria-label="' + esc(label) + '" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fah"/></marker></defs>' + body + "</svg>";
  }
  /* simple line chart: series = [{pts:[[x,y]...], cls, label}] in data units */
  function chart(o) {
    var x0 = 70, x1 = W - 20, y0 = o.h - 40, y1 = 20;
    function sx(v) { return x0 + (v - o.xmin) / (o.xmax - o.xmin) * (x1 - x0); }
    function sy(v) { return y0 - (v - o.ymin) / (o.ymax - o.ymin) * (y0 - y1); }
    var b = L(x0, y0, x1, y0, "fax") + L(x0, y0, x0, y1, "fax");
    (o.xt || []).forEach(function (t) { b += L(sx(t[0]), y0, sx(t[0]), y0 + 5, "fax") + T(sx(t[0]), y0 + 18, t[1], { size: 12, cls: "ftm" }); });
    (o.yt || []).forEach(function (t) { b += L(x0 - 5, sy(t[0]), x0, sy(t[0]), "fax") + L(x0, sy(t[0]), x1, sy(t[0]), "fgrid") + T(x0 - 10, sy(t[0]), t[1], { size: 12, cls: "ftm", anchor: "end" }); });
    if (o.xlabel) b += T((x0 + x1) / 2, o.h - 6, o.xlabel, { size: 12, cls: "ftm" });
    if (o.ylabel) b += '<text x="16" y="' + (y0 + y1) / 2 + '" transform="rotate(-90 16 ' + (y0 + y1) / 2 + ')" font-size="12" text-anchor="middle" class="ftm">' + esc(o.ylabel) + "</text>";
    (o.bands || []).forEach(function (bd) { b += '<rect x="' + sx(bd[0]) + '" y="' + y1 + '" width="' + (sx(bd[1]) - sx(bd[0])) + '" height="' + (y0 - y1) + '" class="' + bd[2] + '"/>' + (bd[3] ? T((sx(bd[0]) + sx(bd[1])) / 2, y1 + 14, bd[3], { size: 12, cls: "ftm", weight: 700 }) : ""); });
    o.series.forEach(function (s) { b += P("M" + s.pts.map(function (p) { return sx(p[0]).toFixed(1) + "," + sy(p[1]).toFixed(1); }).join(" L"), s.cls); if (s.label) { var lp = s.lp || s.pts[s.pts.length - 1]; b += T(sx(lp[0]) + (s.dx || 0), sy(lp[1]) + (s.dy || -12), s.label, { size: 13, weight: 700, cls: s.tcls || "ft" }); } });
    (o.marks || []).forEach(function (m) { b += '<circle cx="' + sx(m[0]) + '" cy="' + sy(m[1]) + '" r="5" class="fdot"/>' + T(sx(m[0]) + (m[3] || 0), sy(m[1]) + (m[4] || -16), m[2], { size: 13, weight: 700 }); });
    return b;
  }

  var F = (C.figures = {});

  F.lifecycle = function () {
    var st = ["ייזום\nותכנון", "הקמה", "מסירה, הרצה\nוקבלה", "הפעלה\nואחזקה", "שיפוץ\nוחידוש", "סוף חיים"], b = "";
    var w = 92, g = 12, x = W - 10 - w;
    st.forEach(function (s, i) { var xx = x - i * (w + g); b += box(xx, 40, w, 64, s, i === 3 ? "fy" : "fb", { size: 13 }); if (i < 5) b += A(xx - 1, 72, xx - g + 1, 72); });
    b += '<path d="M' + (x - 4 * (w + g) + w / 2) + ",106 C" + (x - 4 * (w + g) + w / 2) + ",150 " + (x - 3 * (w + g) + w / 2) + ",150 " + (x - 3 * (w + g) + w / 2) + ',108" class="fl fdash" fill="none" marker-end="url(#ah)"/>';
    b += T(W / 2, 22, "העומס העיקרי של האחזקה בשלב ההפעלה, שנמשך עשרות שנים", { size: 13, cls: "ftm" });
    b += T(x - 3.5 * (w + g) + w / 2, 162, "שיפוץ וחידוש חוזרים כמה פעמים בחיי המבנה", { size: 12, cls: "ftm" });
    return svg(175, b, "שישה שלבים בחיי מבנה, משלב התכנון ועד חידוש או סוף חיים");
  };

  F.stdParts = function () {
    var p = [["חלק 1", "רכיבים וגימור", "כל הבניינים\n(2002, אושר ב־2022)"], ["חלק 2", "בנייני מגורים", "מערכות שירות\n(2011)"], ["חלק 3", "שאינם מגורים", "מערכות שירות\n(2010)"], ["חלק 4", "מסמכי עדות", "התיעוד של\nמה שנבנה בפועל"]];
    var b = "", w = 146, g = 9;
    p.forEach(function (q, i) { var x = W - 6 - w - i * (w + g); b += R(x, 30, w, 150, i === 2 ? "fy" : "fb") + T(x + w / 2, 52, q[0], { size: 15, weight: 800 }) + T(x + w / 2, 86, q[1], { size: 13, weight: 700 }) + T(x + w / 2, 135, q[2], { size: 12, cls: "ftm" }); });
    b += T(W / 2, 14, "ת״י 1525, ניהול תחזוקת בניינים · לפי קטלוג מכון התקנים", { size: 12, cls: "ftm" });
    b += T(W / 2, 200, "חלק 3 הוא החלק הרלוונטי לבניין משרדים כמו בית הדקל", { size: 12, cls: "ftm" });
    return svg(212, b, "ארבעת חלקי ת״י 1525 ותחולתם");
  };

  F.sourceLayers = function () {
    var l = ["דין ותקן רשמי", "חוזה ודרישות מבטח", "הוראות יצרן", "ת״י 1525 (וולונטרי)", "נוהל ארגוני"], b = "";
    l.forEach(function (s, i) { var w = 220 + i * 90, x = (W - w) / 2, y = 20 + i * 44; b += box(x, y, w, 38, s, i === 0 ? "fd" : i === 3 ? "fy" : "fb", { size: 14 }); });
    b += A(40, 230, 40, 30, "fl") + T(22, 130, "גובר", { size: 12, cls: "ftm" });
    b += T(W / 2, 250, "מודל עבודה של הקורס, לא כלל משפטי: מה בודקים קודם", { size: 12, cls: "ftm" });
    return svg(262, b, "חמש שכבות של מקורות מחייבים לפי מודל הקורס, מהדין ועד הנוהל הארגוני");
  };

  F.handover = function () {
    var s = ["בדיקות לפני\nהפעלה", "הפעלה\nוכיול", "בדיקות\nתפקוד", "בדיקה\nמשולבת", "מסירה", "בדיקה\nעונתית"], b = "", w = 92, g = 14;
    s.forEach(function (q, i) { var x = W - 10 - w - i * (w + g); b += box(x, 50, w, 70, q, i === 3 ? "fy" : "fb", { size: 13 }); if (i < 5) b += A(x - 1, 85, x - g + 1, 85); });
    b += T(W / 2, 22, "שלבי ההרצה והקבלה: כל שלב נבדק מול קריטריון כתוב", { size: 13, cls: "ftm" });
    b += T(W / 2, 145, "הבדיקה העונתית: אחרי הקיץ או החורף הראשון, בעומס אמיתי", { size: 12, cls: "ftm" });
    return svg(160, b, "שלבי הרצה וקבלה של מערכות, מבדיקות מפעל ועד קבלה ומסירה");
  };

  F.maintTree = function () {
    var b = box(220, 12, 200, 40, "עבודות אחזקה", "fd");
    b += box(330, 92, 290, 40, "מתוכננת", "fb") + box(40, 92, 220, 40, "בלתי מתוכננת", "fb");
    b += P("M320,52 V72 H475 V92") + P("M320,72 H150 V92");
    [[520, "מונעת\nתקופתית"], [420, "מבוססת\nמצב"], [320, "חזויה"]].forEach(function (l) { b += box(l[0] - 45, 172, 90, 54, l[1], "fb", { size: 13 }); b += P("M475,152 H" + l[0] + " V172"); });
    b += P("M475,132 V152") + box(105, 172, 90, 54, "אחזקת\nשבר", "fy", { size: 13 }) + L(150, 132, 150, 172);
    b += T(470, 244, "מה מפעיל את העבודה: לוח שנה · מדידה שחצתה סף · מגמה", { size: 12, cls: "ftm" });
    b += T(150, 244, "מה מפעיל: הכשל עצמו", { size: 12, cls: "ftm" });
    return svg(258, b, "ארבע שיטות אחזקה בשתי משפחות: מתוכננת (מונעת תקופתית, מבוססת מצב, חזויה) ובלתי מתוכננת (אחזקת שבר)");
  };

  F.bathtub = function () {
    var pts = []; for (var t = 0; t <= 20; t += 0.5) pts.push([t, 2 + 6 * Math.exp(-t / 1.5) + (t > 13 ? Math.pow(t - 13, 2) * 0.18 : 0)]);
    var b = chart({ h: 230, xmin: 0, xmax: 20, ymin: 0, ymax: 12, series: [{ pts: pts, cls: "fs1" }], xlabel: "גיל הציוד", ylabel: "שיעור הכשלים",
      bands: [[0, 4, "fband1", "כשלי הרצה"], [4, 13, "fband0", "כשל אקראי"], [13, 20, "fband2", "בלאי"]] });
    return svg(230, b, "עקומת האמבטיה: שיעור כשלים גבוה בהרצה, נמוך וקבוע באמצע החיים ועולה בבלאי");
  };

  F.pfCurve = function () {
    var pts = []; for (var t = 0; t <= 10; t += 0.25) pts.push([t, t < 3 ? 100 : 100 - Math.pow((t - 3) / 7, 2.2) * 100]);
    var b = chart({ h: 250, xmin: 0, xmax: 10, ymin: 0, ymax: 110, series: [{ pts: pts, cls: "fs1" }], xlabel: "זמן", ylabel: "מצב הציוד",
      marks: [[3.4, 99.5, "P: הכשל ניתן לגילוי", 0, -18], [10, 0, "F: כשל תפקודי", -70, -22]] });
    b += '<line x1="' + (70 + 3.4 / 10 * 550) + '" y1="150" x2="' + (70 + 9.9 / 10 * 550) + '" y2="150" class="fl fdash" marker-start="url(#ah)" marker-end="url(#ah)"/>' + T(70 + 6.4 / 10 * 550, 138, "מרווח P-F: הזמן לתכנן ולתקן", { size: 12, weight: 700 });
    return svg(250, b, "עקומת P-F: מהנקודה שבה אפשר לגלות כשל מתפתח ועד הכשל התפקודי. מרווח הבדיקה צריך להיות קטן ממרווח P-F");
  };

  F.riskMatrix = function () {
    var b = "", s = 40, x0 = 250, y0 = 20, cw = 62;
    function band(r) { return r >= 15 ? "frx" : r >= 10 ? "frh" : r >= 5 ? "frm" : "frl"; }
    for (var p = 5; p >= 1; p--) for (var c = 1; c <= 5; c++) { var r = p * c; b += '<rect x="' + (x0 + (5 - c) * cw) + '" y="' + (y0 + (5 - p) * s) + '" width="' + (cw - 3) + '" height="' + (s - 3) + '" rx="3" class="' + band(r) + '"/>' + T(x0 + (5 - c) * cw + cw / 2 - 1.5, y0 + (5 - p) * s + s / 2 - 1.5, String(r), { size: 13, weight: 700, cls: "ftk" }); }
    for (var i = 1; i <= 5; i++) { b += T(x0 + 5 * cw + 14, y0 + (5 - i) * s + s / 2, String(i), { size: 12, cls: "ftm" }) + T(x0 + (5 - i) * cw + cw / 2, y0 + 5 * s + 14, String(i), { size: 12, cls: "ftm" }); }
    b += T(x0 + 2.5 * cw, y0 + 5 * s + 36, "חומרה", { size: 13, weight: 700 }) + '<text x="' + (x0 + 5 * cw + 36) + '" y="' + (y0 + 2.5 * s) + '" transform="rotate(90 ' + (x0 + 5 * cw + 36) + " " + (y0 + 2.5 * s) + ')" font-size="13" font-weight="700" text-anchor="middle" class="ft">סבירות</text>';
    [["frx", "גבוה מאוד: 15–25"], ["frh", "גבוה: 10–14"], ["frm", "בינוני: 5–9"], ["frl", "נמוך: 1–4"]].forEach(function (q, i) { b += R(200, 30 + i * 28, 16, 16, q[0]) + T(190, 38 + i * 28, q[1], { size: 12, anchor: "end" }); });
    b += T(110, 175, "כלל עקיפה: חומרה 5\nנכנסת לדרג העליון\nגם בסבירות נמוכה", { size: 12, cls: "ftm" });
    return svg(270, b, "מטריצת סיכון 5 על 5 עם ארבע רצועות: נמוך 1 עד 4, בינוני 5 עד 9, גבוה 10 עד 14, גבוה מאוד 15 עד 25");
  };

  F.chillerLoop = function () {
    var b = box(250, 20, 140, 46, "צ׳ילר", "fd") + T(320, 82, "המאייד מקרר את המים", { size: 12, cls: "ftm" });
    b += box(470, 20, 150, 46, "מעבה: סוללה\nומפוחים על הגג", "fb", { size: 12 }) + A(390, 43, 468, 43, "fl fhot") + T(430, 32, "קרר חם", { size: 11, cls: "fthot" });
    b += A(545, 70, 545, 104, "fl fhot") + T(545, 118, "החום נפלט לאוויר החיצוני", { size: 12, cls: "fthot" });
    b += box(30, 120, 150, 46, "יט״א ויחידות\nמפוח־נחשון", "fb", { size: 12 });
    b += P("M250,52 H210 V132 H182", "fl fcold") + T(200, 100, "מים קרים", { size: 12, cls: "ftcold", anchor: "end" });
    b += P("M105,168 V198 H320 V70", "fl fwarm") + T(215, 212, "מים חוזרים חמים יותר", { size: 12, cls: "ftm" });
    b += T(105, 100, "אוויר קר לחללים", { size: 12, cls: "ftm" });
    b += T(490, 170, "בצ׳ילר מקורר מים המעבה מוסר את החום\nלמי העיבוי, ומגדל קירור פולט אותו", { size: 12, cls: "ftm" });
    return svg(225, b, "מחזור הקירור: הצ׳ילר מקרר מים שזורמים ליחידות הטיפול באוויר, וחום הבניין נפלט דרך המעבה");
  };

  F.elecSld = function () {
    var b = box(230, 8, 180, 36, "חיבור 22 ק״ו", "fb", { size: 13 }) + A(320, 44, 320, 62);
    b += box(230, 62, 180, 36, "2 שנאים × 1,000 קו״א", "fb", { size: 13 }) + A(320, 98, 320, 116);
    b += box(210, 116, 220, 40, "לוח ראשי 2,500 A", "fd");
    b += box(480, 8, 140, 36, "גנרטור 500 קו״א", "fb", { size: 12 }) + A(550, 44, 550, 66) + box(480, 66, 140, 32, "מחלף", "fy", { size: 13 }) + P("M550,98 V136 H432", "fl fdash");
    b += A(320, 156, 320, 178) + L(80, 178, 560, 178);
    [["13 לוחות\nקומתיים", 80], ["2 אל־פסק × 80 קו״א\nלחדר התקשורת", 240], ["כ־420 גופי\nתאורת חירום", 400], ["צרכנים\nחיוניים", 560]].forEach(function (q) { b += A(q[1], 178, q[1], 198) + box(q[1] - 72, 198, 144, 44, q[0], "fb", { size: 12 }); });
    b += T(110, 60, "קו מקווקו: גיבוי\nלצרכנים חיוניים", { size: 11, cls: "ftm" });
    return svg(250, b, "תרשים מופשט של מערכת החשמל בבית הדקל: חיבור 22 ק״ו, שני שנאים, לוח ראשי, גנרטור ומחלף, לוחות קומתיים, אל־פסק ותאורת חירום");
  };

  F.thermoScale = function () {
    var b = "", segs = [["1–3°C", "מעקב", "frl"], ["4–15°C", "תיקון מתוכנן", "frm"], ["מעל 15°C", "תיקון דחוף", "frh"]], w = 190;
    segs.forEach(function (s, i) { var x = W - 20 - w - i * (w + 5); b += R(x, 40, w, 40, s[2], 3) + T(x + w / 2, 60, s[0], { size: 15, weight: 800, cls: "ftk" }) + T(x + w / 2, 100, s[1], { size: 14, weight: 700 }); });
    b += T(W / 2, 18, "הפרש טמפרטורה מול רכיב דומה באותו עומס · סולם להמחשה, לפי נוהג מקובל", { size: 12, cls: "ftm" });
    b += T(W / 2, 130, "צילום תרמי שימושי רק בעומס מייצג. בעומס נמוך הממצא נראה קטן מכפי שהוא", { size: 12, cls: "ftm" });
    return svg(145, b, "סולם דחיפות לממצא תרמוגרפי לפי הפרש הטמפרטורה");
  };

  F.waterChain = function () {
    var n = [["שעון מים", "fb"], ["מז״ח ראשי", "fy"], ["מאגר 25 מ״ק\n2 תאים", "fb"], ["3 משאבות\nהגברה", "fb"], ["מיכל לחץ", "fb"], ["קומות", "fb"]], b = "", w = 92, g = 14;
    n.forEach(function (q, i) { var x = W - 8 - w - i * (w + g); b += box(x, 50, w, 56, q[0], q[1], { size: 13 }); if (i < 5) b += A(x - 1, 78, x - g + 1, 78, "fl fcold"); });
    b += T(W / 2, 22, "שרשרת מי השתייה של בית הדקל", { size: 13, weight: 700 });
    b += T(W - 8 - w - w / 2 - g, 128, "מונע זרימה חוזרת\nלרשת", { size: 11, cls: "ftm" });
    b += T(W - 8 - 2.5 * w - 2 * g, 128, "סיכון: מים עומדים", { size: 11, cls: "ftm" });
    b += T(W - 8 - 4.5 * w - 4 * g, 128, "מונע מחזורי\nהתנעה קצרים", { size: 11, cls: "ftm" });
    return svg(150, b, "שרשרת המים: שעון מים, מז״ח ראשי, מאגר, משאבות הגברה, מיכל לחץ והקומות");
  };

  F.hotLoop = function () {
    var b = box(470, 40, 140, 60, "2 דודים\n× 500 ליטר", "fd", { size: 13 });
    b += P("M470,55 H120 V150", "fl fhot") + P("M120,150 H380", "fl fwarm") + P("M470,150 H520 V100", "fl fwarm");
    b += A(300, 55, 290, 55, "fl fhot") + A(260, 150, 270, 150, "fl fwarm");
    [180, 260, 340].forEach(function (x) { b += L(x, 55, x, 80, "fl fhot") + '<circle cx="' + x + '" cy="86" r="6" class="fb"/>'; });
    b += T(260, 30, "מקלחות חדר הכושר", { size: 12, cls: "ftm" });
    b += box(380, 130, 90, 40, "משאבת\nסחרור", "fy", { size: 12 }) + T(250, 176, "קו סחרור: המים חוזרים לדוד בלי הפסקה", { size: 12 });
    b += T(70, 100, "מתחת ל־55°C\nבצנרת: סיכון\nלגיונלה", { size: 12, cls: "fthot" });
    return svg(190, b, "מים חמים עם קו סחרור: הדודים, הקווים למקלחות, משאבת הסחרור והחזרה לדוד");
  };

  F.fireLayers = function () {
    var l = [["גילוי והתראה", "רכזת, כ־900 גלאים, כריזת חירום"], ["כיבוי אוטומטי", "מתזים, שלוש משאבות, מאגר 120 מ״ק"], ["כיבוי ידני", "26 עמדות כיבוי, 110 מטפים"], ["כיבוי בגז", "חדר התקשורת והלוח הראשי"], ["מידור ושליטה בעשן", "דלתות אש, שחרור עשן, על־לחץ"], ["מילוט", "חדרי מדרגות, שילוט, תאורת חירום"]], b = "";
    l.forEach(function (q, i) { var y = 14 + i * 38; b += R(30, y, 580, 32, i % 2 ? "fb" : "fb2") + R(574, y, 36, 32, "ffire") + T(592, y + 16, String(i + 1), { size: 14, weight: 800, cls: "ftw2" }) + T(560, y + 16, q[0], { size: 14, weight: 700, anchor: "end" }) + T(50, y + 16, q[1], { size: 13, cls: "ftm", anchor: "start" }); });
    b += T(W / 2, 252, "כל שכבה מכסה כשל של שכבה אחרת. שכבה אחת לא תקינה פוגעת בכל המערך", { size: 12, cls: "ftm" });
    return svg(262, b, "שש שכבות ההגנה מאש בבית הדקל");
  };

  F.sprinkler = function () {
    var b = box(500, 130, 120, 60, "מאגר מי כיבוי\n120 מ״ק", "fb", { size: 12 });
    b += box(320, 100, 130, 34, "משאבה חשמלית", "fd", { size: 12 }) + box(320, 140, 130, 34, "משאבת דיזל", "fd", { size: 12 }) + box(320, 180, 130, 34, "משאבת ג׳וקי", "fy", { size: 12 });
    b += A(500, 160, 452, 117) + A(500, 160, 452, 157) + A(500, 160, 452, 197);
    b += P("M320,117 H260 V60", "fl") + P("M320,157 H260") + P("M320,197 H260 V157");
    b += box(190, 30, 140, 30, "מגוף מפוקח", "fy", { size: 12 }) + box(30, 30, 140, 30, "מערכת אזעקה", "fb", { size: 12 }) + A(190, 45, 172, 45);
    b += L(100, 60, 100, 90) + L(30, 90, 170, 90);
    [50, 100, 150].forEach(function (x) { b += L(x, 90, x, 104) + '<path d="M' + (x - 7) + ",104 h14 l-7,9 z\" class=\"fb\"/>"; });
    b += T(100, 132, "ראשי מתזים: כל ראש נפתח\nלבד, רק מחום מקומי", { size: 11, cls: "ftm" });
    b += T(230, 240, "הג׳וקי שומר על לחץ במערכת. התנעות תכופות שלו מעידות על דליפה", { size: 12, cls: "ftm" });
    return svg(255, b, "מערכת מתזים: מאגר, משאבה חשמלית, משאבת דיזל, משאבת ג׳וקי, מגוף מפוקח, מערכת אזעקה וראשי מתזים");
  };

  F.lift = function () {
    var b = R(240, 10, 160, 50, "fd") + T(320, 35, "חדר מכונות: מנוע,\nבקר ומגביל מהירות", { size: 12, cls: "ftw", weight: 600 });
    b += R(260, 60, 120, 220, "fb2", 0);
    b += L(290, 60, 290, 110, "fl") + L(367, 60, 367, 150, "fl");
    b += box(268, 110, 56, 70, "תא", "fy", { size: 13 }) + box(340, 150, 54, 60, "משקל\nנגדי", "fb", { size: 11 });
    b += L(266, 120, 266, 280, "fl fdash") + T(230, 190, "מסילות", { size: 12, cls: "ftm", anchor: "end" });
    b += box(268, 255, 104, 22, "בולמים בבור", "fb", { size: 11 });
    b += T(470, 120, "תופסנים: עוצרים את התא\nכשמגביל המהירות מזהה חריגה", { size: 12, anchor: "start", cls: "ftm" }) + A(468, 128, 326, 140);
    b += T(470, 200, "מגעי דלת: אין תנועה\nכשדלת פתוחה", { size: 12, anchor: "start", cls: "ftm" }) + A(468, 205, 326, 165);
    return svg(290, b, "מעלית חשמלית: חדר מכונות, תא, משקל נגדי, מסילות, תופסנים ובולמים");
  };

  F.roofSection = function () {
    var l = [["ציפוי עליון מגן", "fb"], ["יריעה ביטומנית, שכבה 2", "fd"], ["יריעה ביטומנית, שכבה 1", "fd"], ["שכבת שיפוע", "fb2"], ["תקרת בטון", "fb"]], b = "";
    l.forEach(function (q, i) { var y = 40 + i * 30; b += '<polygon points="120,' + (y + 10) + " 520," + y + " 520," + (y + 26) + " 120," + (y + 36) + '" class="' + q[1] + '"/>' + T(320, y + 17, q[0], { size: 13, weight: 700, cls: q[1] === "fd" ? "ftw" : "ft" }); });
    b += R(90, 20, 30, 176, "fb2", 0) + P("M120,50 V30 H96", "fl") + T(70, 120, "מעקה\nוהגבהת\nאיטום", { size: 12, cls: "ftm" });
    b += box(530, 160, 90, 40, "קולטן", "fy", { size: 12 }) + A(522, 52, 560, 158, "fl fcold");
    b += T(W / 2, 14, "חתך מופשט של הגג בבית הדקל · השיפוע מוביל את המים לקולטנים", { size: 12, cls: "ftm" });
    b += T(330, 214, "רוב החדירות מתחילות בפרטים: הגבהות, מעברי צנרת, בסיסי ציוד, קולטנים", { size: 12, cls: "ftm" });
    return svg(226, b, "חתך גג שטוח: תקרת בטון, שכבת שיפוע, שתי שכבות יריעה ביטומנית וציפוי מגן, הגבהת איטום במעקה וקולטן");
  };

  F.assetTree = function () {
    var lv = [["אתר ומבנה", "בית הדקל", "fd"], ["מערכת", "מיזוג אוויר", "fb"], ["תת־מערכת", "ייצור מים קרים", "fb"], ["נכס", "צ׳ילר 1 · DKL-HV-CH-01", "fy"], ["רכיב", "המדחס של צ׳ילר 1", "fb"]], b = "";
    lv.forEach(function (q, i) { var y = 10 + i * 46, x = 300 - i * 50; b += T(620, y + 17, q[0], { size: 13, weight: 700, anchor: "end", cls: "ftm" }) + box(x, y, 230, 34, q[1], q[2], { size: 13 }); if (i) b += L(x + 80, y - 12, x + 80, y); });
    b += T(120, 40, "לכל נכס יש אב אחד", { size: 12, cls: "ftm" });
    return svg(240, b, "היררכיית נכסים בחמש רמות: אתר ומבנה, מערכת, תת־מערכת, נכס ורכיב, בדוגמה של צ׳ילר 1 בבית הדקל");
  };

  F.fciBands = function () {
    var b = "", x0 = 40, w = 560, max = 15;
    function sx(v) { return x0 + w - v / max * w; }
    b += R(sx(5), 50, w * 5 / max, 36, "frl", 0) + R(sx(10), 50, w * 5 / max, 36, "frm", 0) + R(sx(15), 50, w * 5 / max, 36, "frh", 0);
    b += T((sx(0) + sx(5)) / 2, 68, "טוב: מתחת ל־5%", { size: 13, weight: 700, cls: "ftk" }) + T((sx(5) + sx(10)) / 2, 68, "בינוני: 5% עד 10%", { size: 13, weight: 700, cls: "ftk" }) + T((sx(10) + sx(15)) / 2, 68, "ירוד: מעל 10%", { size: 13, weight: 700, cls: "ftk" });
    b += L(sx(5.0), 44, sx(5.0), 92, "fl") + T(sx(5.0) + 40, 30, "בית הדקל היום: כ־5.0%", { size: 12, weight: 700 });
    b += L(sx(5.3), 44, sx(5.3), 92, "fl fdash") + T(sx(5.3) - 30, 110, "שנה הבאה, אם הפער יגדל: 5.3%", { size: 12, weight: 700 });
    return svg(125, b, "רצועות מדד מצב המבנה FCI ומיקום בית הדקל");
  };

  F.lccLines = function () {
    var a = [], bb = [], r = 0.05, A0 = 420000, B0 = 560000, a1 = 203000, b1 = 162000, ca = A0, cb = B0;
    a.push([0, A0 / 1e6]); bb.push([0, B0 / 1e6]);
    for (var t = 1; t <= 15; t++) { ca += a1 / Math.pow(1 + r, t); cb += b1 / Math.pow(1 + r, t); a.push([t, ca / 1e6]); bb.push([t, cb / 1e6]); }
    var b = chart({ h: 260, xmin: 0, xmax: 15, ymin: 0, ymax: 2.8, xlabel: "שנים", ylabel: "מיליון ₪, בערכי היום",
      xt: [[0, "0"], [3, "3"], [5, "5"], [10, "10"], [15, "15"]], yt: [[0, "0"], [1, "1"], [2, "2"]],
      series: [{ pts: a, cls: "fs2", label: "חלופה א׳ ≈ ₪2.53M", dx: -60, dy: -14 }, { pts: bb, cls: "fs1", label: "חלופה ב׳ ≈ ₪2.24M", dx: -60, dy: 18 }],
      marks: [[3.8, (A0 + a1 * (1 - Math.pow(1.05, -3.8)) / 0.05) / 1e6, "נקודת איזון: בין שנה 3 לשנה 4", 60, -48]] });
    return svg(260, b, "עלות מצטברת מהוונת של שני צ׳ילרים: חלופה ב׳ יקרה יותר ברכישה וזולה יותר אחרי כשלוש וחצי שנים");
  };

  F.capacity = function () {
    var rows = [["שעות ברוטו בשנה", 2184, "fb"], ["שעות נטו (בלי חופשות, מחלה, הדרכות)", 1800, "fb"], ["זמן עבודה בפועל (60%)", 1080, "fy"]], b = "";
    rows.forEach(function (q, i) { var w = q[1] / 2184 * 380, y = 30 + i * 50; b += R(600 - w, y, w, 36, q[2], 3) + T(600 - w - 10, y + 18, q[1].toLocaleString("en-US"), { size: 15, weight: 800, anchor: "end" }) + T(600 - 10, y + 18, q[0], { size: 13, weight: 600, anchor: "end" }); });
    b += T(W / 2, 14, "טכנאי אחד בשנה · 60% הוא כלל אצבע של הקורס, לא נתון מדוד", { size: 12, cls: "ftm" });
    return svg(190, b, "משעות ברוטו לזמן עבודה בפועל: 2,184 שעות, 1,800 שעות נטו, 1,080 שעות עבודה בפועל");
  };

  F.loadProfile = function () {
    var pts = [], kw = function (h) { return h < 6 ? 210 : h < 8 ? 210 + (h - 6) * 330 : h < 15 ? 870 + (h - 8) / 7 * 180 : h < 17 ? 1050 - (h - 15) * 60 : h < 19 ? 930 - (h - 17) * 360 : 210; };
    for (var h = 0; h <= 24; h += 0.25) pts.push([h, kw(h)]);
    var b = chart({ h: 250, xmin: 0, xmax: 24, ymin: 0, ymax: 1200, xlabel: "שעה ביום קיץ (להמחשה)", ylabel: "הספק (קילוואט)",
      xt: [[0, "00"], [6, "06"], [12, "12"], [17, "17"], [23, "23"]], yt: [[0, "0"], [400, "400"], [800, "800"], [1200, "1,200"]],
      bands: [[17, 23, "fband2", "פסגת קיץ"]], series: [{ pts: pts, cls: "fs1" }],
      marks: [[3, 210, "עומס בסיס: 210", 0, -18], [15, 1050, "שיא: 1,050 ב־15:00", -40, -16], [19, 210, "כיבוי ב־19:00", 30, -18]] });
    return svg(250, b, "פרופיל צריכה ביום קיץ בבית הדקל: עומס בסיס 210 קילוואט, עלייה ב־06:00, שיא 1,050 קילוואט ב־15:00 וירידה ב־19:00");
  };

  F.woCycle = function () {
    var s = ["קבלה\nומיון", "פתיחה\nותעדוף", "תכנון", "שיבוץ\nוביצוע", "תיעוד וסגירה\nטכנית", "אישור\nומשוב"], b = "";
    var pos = [[320, 28], [500, 85], [500, 175], [320, 230], [140, 175], [140, 85]];
    pos.forEach(function (p, i) { b += box(p[0] - 62, p[1] - 22, 124, 44, s[i], i === 4 ? "fy" : "fb", { size: 13 }); var q = pos[(i + 1) % pos.length]; var dx = q[0] - p[0], dy = q[1] - p[1], d = Math.sqrt(dx * dx + dy * dy); var ox = Math.abs(dx) > 1 ? 66 : 0, oy = 24; b += A(p[0] + dx / d * (Math.abs(dy / d) > 0.9 ? 0 : ox), p[1] + dy / d * oy, q[0] - dx / d * (Math.abs(dy / d) > 0.9 ? 0 : ox), q[1] - dy / d * oy); });
    b += T(320, 130, "לכל שלב\nסטטוס במערכת", { size: 14, weight: 800 });
    return svg(258, b, "מחזור הזמנת עבודה בשישה שלבים: קבלה ומיון, פתיחה ותעדוף, תכנון, שיבוץ וביצוע, תיעוד וסגירה טכנית, אישור ומשוב");
  };

  F.contractSpectrum = function () {
    var c = ["שעות\nוחומרים", "מחירון", "פאושלי", "מבוסס\nביצועים"], b = "", w = 130, g = 20;
    b += '<defs><linearGradient id="gr" x1="1" x2="0"><stop offset="0" stop-color="#0E86B4"/><stop offset="1" stop-color="#E8590C"/></linearGradient></defs>';
    b += '<rect x="30" y="120" width="580" height="12" rx="6" fill="url(#gr)"/>';
    c.forEach(function (q, i) { var x = W - 40 - w - i * (w + g); b += box(x, 40, w, 60, q, i === 3 ? "fy" : "fb", { size: 14 }); });
    b += T(560, 152, "הסיכון אצל המזמין\nפיקוח צמוד על כמויות", { size: 12, cls: "ftm" }) + T(90, 152, "הסיכון עובר לקבלן\nצריך מדדים ומדידה", { size: 12, cls: "ftm" });
    b += T(W / 2, 16, "ארבע שיטות תשלום לשירותי אחזקה", { size: 13, weight: 700 });
    return svg(180, b, "ארבע שיטות תשלום מחוזה שעות וחומרים ועד חוזה מבוסס ביצועים, והעברת הסיכון מהמזמין לקבלן");
  };

  F.permitFlow = function () {
    var s = [["בקשה", "fb"], ["הערכת\nסיכונים", "fb"], ["בדיקה בשטח\nוחתימה", "fy"], ["ביצוע\nוביקורת", "fb"], ["סגירה\nוחתימה", "fd"]], b = "", w = 108, g = 22;
    s.forEach(function (q, i) { var x = W - 8 - w - i * (w + g); b += box(x, 40, w, 60, q[0], q[1], { size: 13 }); if (i < 4) b += A(x - 1, 70, x - g + 1, 70); });
    b += T(W / 2, 18, "מחזור היתר עבודה", { size: 13, weight: 700 });
    b += T(W / 2, 125, "היתר שנחתם במשרד בלי שאיש ראה את המקום הוא טופס, לא היתר", { size: 12, cls: "ftm" });
    return svg(140, b, "מחזור היתר עבודה: בקשה, הערכת סיכונים, בדיקה בשטח וחתימה, ביצוע וביקורת, סגירה");
  };

  F.fiveQ = function () {
    var q = [["מקור", "מה מחייב,\nבאיזה נוסח"], ["תדירות", "כל כמה זמן,\nומאיזה מועד"], ["מבצע", "מי מוסמך\nלבצע"], ["רשומה", "איזה מסמך\nמוכיח"], ["בעלים", "מי בבניין\nאחראי"]], b = "", w = 112, g = 9;
    q.forEach(function (x, i) { var xx = W - 8 - w - i * (w + g); b += R(xx, 30, w, 110, i === 0 ? "fy" : "fb") + T(xx + w / 2, 18 + 34, x[0], { size: 15, weight: 800 }) + T(xx + w / 2, 100, x[1], { size: 12, cls: "ftm" }); });
    b += T(W / 2, 14, "חמש שאלות לכל חובה", { size: 13, weight: 700 }) + T(W / 2, 160, "שורה במרשם הציות מלאה רק כשיש תשובה לכל החמש", { size: 12, cls: "ftm" });
    return svg(172, b, "חמש שאלות לכל חובה: מקור, תדירות, מבצע, רשומה ובעלים");
  };

  F.planParts = function () {
    var p = ["נכסים\nוקריטיות", "לוח טיפולים\nובדיקות", "כוח אדם\nוחוזים", "תקציב", "מדדים\nויעדים", "בטיחות\nוחירום", "עמוד\nלהנהלה"], b = "", w = 80, g = 7;
    p.forEach(function (q, i) { var x = W - 6 - w - i * (w + g); b += box(x, 40, w, 70, q, i === 6 ? "fd" : i === 3 ? "fy" : "fb", { size: 12 }); });
    b += T(W / 2, 18, "שבעת החלקים של תכנית האחזקה השנתית", { size: 13, weight: 700 });
    b += T(W / 2, 135, "כל חלק נבנה בפרקים קודמים, והפרויקט המסכם מחבר אותם", { size: 12, cls: "ftm" });
    return svg(150, b, "שבעת החלקים של תכנית האחזקה השנתית");
  };

  F.pumpCost = function () {
    var b = "", rows = [["שבר", "₪48,000 כל 4 שנים", 12000, "frh"], ["מונעת", "₪2,400 בשנה + כשל אחד ב־12 שנים", 6400, "frl"]];
    rows.forEach(function (q, i) { var w = q[2] / 12000 * 300, y = 44 + i * 62; b += T(624, y + 14, q[0], { size: 15, weight: 800, anchor: "end" }) + T(624, y + 36, q[1], { size: 11, cls: "ftm", anchor: "end" }) + R(440 - w, y + 4, w, 36, q[3], 3) + T(440 - w - 8, y + 22, "₪" + q[2].toLocaleString("en-US"), { size: 15, weight: 800, anchor: "end" }); });
    b += T(W / 2, 16, "משאבה: עלות שנתית ממוצעת לפי שיטה (להמחשה)", { size: 13, weight: 700 });
    return svg(175, b, "השוואת עלות שנתית למשאבה: שבר 12,000 ש״ח בשנה מול מונעת 6,400 ש״ח בשנה");
  };

  F.availability = function () {
    var b = "", items = [["99%", 87.6], ["99.5%", 43.8], ["99.9%", 8.8]], w = 170;
    items.forEach(function (q, i) { var x = W - 20 - w - i * (w + 25); b += R(x, 40, w, 90, i === 0 ? "fy" : "fb") + T(x + w / 2, 70, "זמינות " + q[0], { size: 15, weight: 800 }) + T(x + w / 2, 105, q[1] + " שעות השבתה\nבשנה", { size: 13, cls: "ftm" }); });
    b += T(W / 2, 16, "כמה השבתה מסתתרת מאחורי אחוז זמינות (8,760 שעות בשנה)", { size: 13, weight: 700 });
    return svg(145, b, "זמינות 99% היא 87.6 שעות השבתה בשנה, 99.5% היא 43.8 שעות, 99.9% היא 8.8 שעות");
  };

  /* placement: chapter.segment.screen -> figure id; inserted after the screen's first block */
  C.figPlace = {
    "1.3.1": "lifecycle", "2.1.2": "stdParts", "2.3.1": "sourceLayers", "3.2.2": "handover", "4.1.2": "maintTree", "4.2.3": "pumpCost",
    "4.3.2": "bathtub", "4.4.2": "pfCurve", "5.2.4": "riskMatrix", "6.1.3": "chillerLoop", "7.1.1": "elecSld", "7.3.3": "thermoScale",
    "8.1.1": "waterChain", "8.1.3": "hotLoop", "9.1.1": "fireLayers", "9.1.3": "sprinkler", "10.1.2": "lift", "11.2.1": "roofSection",
    "12.1.2": "assetTree", "12.5.4": "fciBands", "13.3.4": "lccLines", "14.3.3": "capacity", "15.2.2": "loadProfile", "16.2.4": "woCycle",
    "16.4.4": "availability", "17.2.1": "contractSpectrum", "18.1.4": "permitFlow", "19.1.2": "fiveQ", "20.1.2": "planParts"
  };
  C.figureHTML = function (id) {
    var f = F[id]; if (!f) return "";
    try { return '<figure class="fig">' + f() + "</figure>"; } catch (e) { console.error(e); return ""; }
  };
})();

/* chapter hero photos from Unsplash (hotlinked per Unsplash guidelines) */
window.COURSE.photos = {"1": ["1748027869634-fc2e545cfb0c", "Citadel Life Safety", "citadellifesafety"], "2": ["1661732017120-f487ae211533", "Kelly Sikkema", "kellysikkema"], "3": ["1744296133544-bbc0906cbc89", "Ben Koorengevel", "benkoorengevel"], "4": ["1576446470246-499c738d1c8e", "Mark Kats", "bulava92"], "5": ["1581094488379-6a10d04c0f04", "ThisisEngineering", "thisisengineering"], "6": ["1776860153678-b204dccd0f65", "alpha innotec", "alpha_innotec"], "7": ["1758101755915-462eddc23f57", "Toolmash Expo", "toolmash"], "8": ["1618840626133-54463084a141", "Peter Herrmann", "tama66"], "9": ["1785682117437-91f081385f6b", "Valentin Lacoste", "valentinlacoste"], "10": ["1630595112478-6a81b0434736", "Andrew Spencer", "apspencer"], "11": ["1621831337128-35676ca30868", "Kenrick Baksh", "kenrick"], "12": ["1761558794306-466448dab4bc", "Phil Hearing", "philhearing"], "13": ["1648201637025-1c77b9be3013", "Aaron Lefler", "alefler"], "14": ["1577394732330-38cef75bc388", "Eliza Diamond", "eliza28diamonds"], "15": ["1750935578389-6e1445f5fd8d", "Zulfugar Karimov", "zulfugarkarimov"], "16": ["1526628953301-3e589a6a8b74", "Stephen Dawson", "dawson2406"], "17": ["1450101499163-c8848c66ca85", "Scott Graham", "amstram"], "18": ["1622612063021-116cc3407145", "Mufid Majnun", "mufidpwt"], "19": ["1775893748979-a985524cfbaf", "Po-Hsuan Huang", "aben20807"], "20": ["1635604912939-b8215528a788", "Vadim Babenko", "vakerbv"]};
