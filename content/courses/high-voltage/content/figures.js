/* Diagrams for chapters 1-9. Every label and number comes from the screen the figure sits on.
   The electrical symbols and the live / dead line styles are the ones used by the switching practices (sw-* classes in css/app.css). */
(function () {
  "use strict";
  var C = window.COURSE, G = C.fig, F = C.figures;
  var W = G.W, R = G.R, L = G.L, A = G.A, P = G.P, svg = G.svg;

  /* `22 kV` inside a Hebrew label is isolated left-to-right, so number and unit keep their order */
  function q(s) { return String(s).replace(/`([^`]+)`/g, "\u2066$1\u2069"); }
  function T(x, y, s, o) { return G.T(x, y, q(s), o); }
  function E(x, y, s, o) { o = o || {}; o.anchor = "end"; return T(x, y, s, o); }     // right edge at x
  function S(x, y, s, o) { o = o || {}; o.anchor = "start"; return T(x, y, s, o); }   // left edge at x
  function ci(x, y, r, cls, st) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + cls + '"' + (st ? ' style="' + st + '"' : "") + "/>"; }
  function pa(d, cls, st) { return '<path d="' + d + '" class="' + (cls || "") + '"' + (st ? ' style="' + st + '"' : "") + "/>"; }
  function tint(n, o) { return "fill:var(--cat" + n + ");fill-opacity:" + o + ";stroke:none"; }
  function hatch(id, cls, gap) { return '<defs><pattern id="' + id + '" width="' + gap + '" height="' + gap + '" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="' + gap + '" class="' + cls + '" style="stroke-width:1.6"/></pattern></defs>'; }
  function live(x1, y1, x2, y2) { return L(x1, y1, x2, y2, "sw-live"); }
  function dead(x1, y1, x2, y2) { return L(x1, y1, x2, y2, "sw-dead"); }
  function dim(x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="fl" marker-start="url(#ah)" marker-end="url(#ah)"/>'; }
  function bolt(x, y, k) { k = k || 1; return '<g><path transform="translate(' + x + "," + y + ") scale(" + k + ')" d="M3,-13 L-8,3 L-1,3 L-4,13 L8,-4 L1,-4 Z" class="fy" style="stroke-width:' + 1.4 / k + '"/></g>'; }   // in a group: css darkens a text that directly follows .fy

  /* phone-first figure: 360 wide, whole on a phone (class "fit"), capped at 460px on wide screens, with its own arrow marker */
  function fit(h, body, label) {
    return '<svg class="fit" style="max-width:460px;margin:0 auto" viewBox="0 0 360 ' + h + '" role="img" aria-label="' + C.esc(label) + '" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ahn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" class="fah"/></marker></defs>' + body.replace(/url\(#ah\)/g, "url(#ahn)") + "</svg>";
  }
  G.fit = fit;

  /* symbols on a vertical line, centred at x,y */
  function cb(x, y, on, r) { r = r || 13; return R(x - r, y - r, 2 * r, 2 * r, "sw-sym", 0) + (on ? L(x, y - r, x, y + r, "sw-b") : L(x - r, y, x + r, y, "sw-b")); }
  function cbh(x, y, on) { return R(x - 13, y - 13, 26, 26, "sw-sym", 0) + (on ? L(x - 13, y, x + 13, y, "sw-b") : L(x, y - 13, x, y + 13, "sw-b")); }
  function ds(x, y, on) { return R(x - 18, y - 17, 36, 34, "sw-gap", 0) + L(x, y - 18, x, y - 15, "sw-b") + L(x - 8, y - 15, x + 8, y - 15, "sw-b") + ci(x, y + 14, 3, "sw-dot") + L(x, y + 14, on ? x : x - 17, on ? y - 15 : y - 9, "sw-b"); }
  function lbs(x, y, on) { return R(x - 18, y - 17, 36, 34, "sw-gap", 0) + L(x - 8, y - 17, x + 8, y - 17, "sw-b") + ci(x, y + 14, 3, "sw-dot") + L(x, y + 14, on ? x : x - 17, on ? y - 7 : y - 7, "sw-b") + ci(x, y - 11, 4.5, "sw-sym"); }
  function earth(x, y) { return L(x - 12, y, x + 12, y, "sw-b") + L(x - 8, y + 6, x + 8, y + 6, "sw-b") + L(x - 4, y + 12, x + 4, y + 12, "sw-b"); }
  function earthL(x, y) { return L(x, y - 12, x, y + 12, "sw-b") + L(x - 6, y - 8, x - 6, y + 8, "sw-b") + L(x - 12, y - 4, x - 12, y + 4, "sw-b"); }
  function tx(x, y, r) { r = r || 15; return ci(x, y - r * 0.6, r, "sw-sym") + ci(x, y + r * 0.6, r, "sw-sym nofill"); }
  function ct(x, y, cls) { return ci(x, y, 9, "sw-sym") + L(x, y - 9, x, y + 9, cls || "sw-live") + L(x + 9, y, x + 24, y, "fl") + L(x + 14, y + 5, x + 18, y - 5, "fl") + L(x + 18, y + 5, x + 22, y - 5, "fl"); }
  /* earthing switch to the left of a line: joint at x, blade, earth symbol */
  function esL(x, y, on, cls) { return L(x, y, x - 34, y, cls || "sw-live") + ci(x, y, 4, "sw-dot") + ci(x - 36, y, 3, "sw-dot") + L(x - 36, y, on ? x - 62 : x - 58, on ? y : y - 16, "sw-b") + L(x - 63, y - 7, x - 63, y + 7, "sw-b") + L(x - 63, y, x - 76, y, "fl") + earthL(x - 76, y); }
  function man(x, y, h, o) {   // standing person, feet at x,y. o: { hand: [x, y], legs: half spread }
    var s = h / 100, sw = "stroke:var(--text);stroke-linecap:round;stroke-linejoin:round;fill:none;stroke-width:", g = o.legs || 5 * s;
    return ci(x, y - 91 * s, 9 * s, "sw-dot") + pa("M" + x + "," + (y - 74 * s) + " V" + (y - 48 * s), "", sw + 15 * s) + pa("M" + (x - 1) + "," + (y - 46 * s) + " L" + (x - g) + "," + (y - 3.5 * s) + " M" + (x + 1) + "," + (y - 46 * s) + " L" + (x + g) + "," + (y - 3.5 * s), "", sw + 7 * s) +
      pa("M" + x + "," + (y - 76 * s) + " L" + o.hand[0] + "," + o.hand[1], "", sw + 5 * s) + pa("M" + (x + 6 * s) + "," + (y - 75 * s) + " L" + (x + 10 * s) + "," + (y - 45 * s), "", sw + 5 * s);
  }

  /* ---- 1 ---- */
  F.c01_boundary = function () {
    var b = R(436, 8, 196, 344, "fb2", 6), y = 118;
    b += T(534, 28, "חברת החשמל", { size: 17, weight: 800 }) + T(215, 28, "המפעל", { size: 17, weight: 800 });
    b += L(40, y, 340, y, "sw-live bus") + live(340, y, 600, y) + cbh(566, y, true) + T(566, 156, "המיתוג בצד\nהשני של הכבל", { size: 13 }) + T(490, 96, "כבל `22 kV`", { size: 14, weight: 700 });
    b += R(350, 78, 86, 80, "fl fdash", 0).replace("/>", ' style="fill:none"/>') + pa("M436," + (y - 9) + " L436," + (y + 9) + " L420," + y + " Z", "sw-dot") + cbh(386, y, true) + T(393, 64, "`J01`", { size: 15, weight: 800 }) + T(393, 174, "כניסה", { size: 13 });
    b += L(436, 46, 436, 352, "fl").replace("/>", ' style="stroke:var(--accent);stroke-width:8"/>') + L(431, 46, 431, 352) + L(441, 46, 441, 352);
    b += T(536, 222, "נקודת הגבול", { size: 16, weight: 800 }) + T(536, 254, "הכבל שייך לחברת החשמל.\nמתא הכבל של `J01` והלאה:\nהמפעל", { size: 13 }) + A(462, 222, 446, 222);
    b += T(190, 92, "פס הצבירה של `MV-1`", { size: 14, weight: 700 });
    [["J02", 306], ["J03", 240], ["J04", 174], ["J05", 108], ["J06", 46]].forEach(function (f, i) {
      var x = f[1];
      b += S(x + 6, y + 22, "`" + f[0] + "`", { size: 14, weight: 800 });
      if (i === 4) { b += dead(x, y + 5, x, 200) + T(x, 216, "שמור", { size: 13 }); return; }
      b += live(x, y, x, i ? 200 : 186) + tx(x, i ? 218 : 200, i ? 14 : 9);
      if (!i) b += T(x, 230, "מדידה", { size: 13 }) + "<g>" + R(x - 26, 193, 13, 13, "fy", 2) + "</g>";
      else b += live(x, 241, x, 290) + L(x - 26, 290, x + 26, 290, "sw-live bus") + E(x - 17, 218, "`T" + i + "`", { size: 14, weight: 800 }) + T(x, 312, "לוח `" + "ABC"[i - 1] + "`", { size: 14, weight: 700 });
    });
    b += R(400, 330, 13, 13, "fy", 2) + "<g>" + E(392, 337, "חותמות על ציוד המנייה: של חברת החשמל", { size: 13 }) + "</g>";
    return svg(360, b, "תרשים חד־קווי של נקודת הגבול בגלעד־פלסט. מימין, בצד חברת החשמל: המיתוג הרחוק וכבל 22 קילו־וולט שמגיע אל J01. קו עבה מסמן את הגבול. משמאל, בצד המפעל: מתא הכבל של J01 והלאה, פס הצבירה, שדות J02 עד J06, השנאים T1, T2 ו־T3 והלוחות A, B ו־C. החותמות על ציוד המנייה ב־J02 שייכות לחברת החשמל");
  };

  /* ---- 2 ---- */
  F.c02_touch = function () {
    var g = 300, b = "";
    // potential of the ground surface: flat over the earthing system, falling outside it (scaled drawing, no values)
    b += L(30, 160, 620, 160, "fax") + P("M620,62 H400 C330,64 270,128 30,150", "fs1") + L(620, 50, 60, 50, "fs2 fdash");
    b += T(320, 18, "בזמן תקלה לאדמה: מתח ביחס לאדמה רחוקה (להמחשה)", { size: 14, weight: 700 });
    b += E(612, 36, "המתכות שמחוברות להארקה", { size: 13 }) + S(150, 100, "פני הקרקע", { size: 13 }) + S(36, 174, "`0`", { size: 12, cls: "ftm" });
    b += dim(110, 53, 110, 143) + E(102, 100, "הפרש\nגדול", { size: 15, weight: 800 }) + L(520, 50, 520, 62, "fl") + T(520, 84, "הפרש קטן", { size: 15, weight: 800 });
    // the scene
    b += R(20, g, 600, 66, "fb2", 0) + L(20, g, 620, g, "fl");
    b += R(556, 206, 50, g - 206, "fb", 2) + L(563, 246, 563, 262, "sw-b") + T(581, 226, "דלת", { size: 13 });
    b += pa("M581," + g + " V322 M430,322 H606 M450,322 V340 M518,322 V340 M590,322 V340", "sw-b");
    b += T(510, 355, "מערכת ההארקה", { size: 13 });
    b += man(520, g, 92, { hand: [563, 252] });
    b += pa("M440,322 V276 H60", "sw-b", "stroke-width:5") + pa("M60,276 V" + g, "sw-b", "stroke-width:5") + T(270, 262, "גדר או צינור שיוצאים מהמתחם", { size: 13 });
    b += man(130, g, 92, { hand: [96, 274] });
    b += T(520, 194, "בתוך המתקן", { size: 14, weight: 700 }) + T(130, 194, "בקצה, מחוץ להארקה", { size: 14, weight: 700 });
    b += T(210, 334, "קרקע רחוקה: המתח שלה שונה", { size: 13 });
    return svg(374, b, "מתח מגע בזמן תקלה לאדמה. בתוך המתקן כל המתכות מחוברות יחד, ומתח הקרקע קרוב למתח של הדלת, ולכן ההפרש בין היד לרגליים קטן. גדר או צינור שיוצאים מהמתחם נושאים את המתח של ההארקה למקום שבו מתח הקרקע נמוך, ושם ההפרש בין היד לרגליים גדול");
  };
  F.c02_step = function () {
    var x0 = 74, x1 = 616, y0 = 232, y1 = 40, b = "", pts = [], r;
    function sx(v) { return x0 + (v - 4.5) / 2 * (x1 - x0); }
    function sy(v) { return y0 - (v - 220) / 140 * (y0 - y1); }
    for (r = 4.5; r <= 6.501; r += 0.1) pts.push(sx(r).toFixed(1) + "," + sy(10000 / (2 * Math.PI * r)).toFixed(1));
    b += L(x0, y0, x1, y0, "fax") + L(x0, y0, x0, y1 - 10, "fax") + P("M" + pts.join(" L"), "fs1");
    b += T(350, 16, "מתח הקרקע לפי המרחק מנקודת התקלה (מודל פשוט, להמחשה)", { size: 14, weight: 700 });
    [[5, 318], [5.2, 306], [5.8, 274]].forEach(function (p) {
      b += L(sx(p[0]), sy(p[1]), sx(p[0]), p[0] === 5.8 ? 300 : p[0] === 5.2 ? 352 : 352, "fgrid") + L(x0, sy(p[1]), sx(p[0]), sy(p[1]), "fgrid") + ci(sx(p[0]), sy(p[1]), 5, "fdot");
      b += E(x0 - 6, sy(p[1]), "`" + p[1] + " V`", { size: 13, weight: 700 });
    });
    b += T(sx(5) - 4, y0 + 16, "`5 m`", { size: 13, weight: 700 }) + S(sx(5.2) + 4, y0 + 16, "`5.2 m`", { size: 13, weight: 700 }) + T(sx(5.8), y0 + 16, "`5.8 m`", { size: 13, weight: 700, cls: "ft" }) + E(x1, y0 - 14, "רחוק מהתקלה", { size: 13, cls: "ftm" });
    b += dim(sx(5.8) + 22, sy(318), sx(5.8) + 22, sy(274)) + L(sx(5), sy(318), sx(5.8) + 28, sy(318), "fgrid") + L(sx(5.8), sy(274), sx(5.8) + 28, sy(274), "fgrid") + S(sx(5.8) + 34, sy(296), "`44 V` בין\nהרגליים", { size: 14, weight: 700 });
    function foot(x, y) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="13" ry="6" class="sw-dot"/>'; }
    b += dim(sx(5) + 15, 300, sx(5.8) - 15, 300) + foot(sx(5), 300) + foot(sx(5.8), 300) + T(sx(5.4), 284, "צעד של `80 cm`", { size: 14 }) + E(x1, 300, "הפרש `44 V`", { size: 16, weight: 800 });
    b += foot(sx(5), 352) + foot(sx(5.2), 352) + S(sx(5.2) + 22, 352, "צעד של `20 cm`", { size: 14 }) + E(x1, 352, "הפרש `12 V`", { size: 16, weight: 800 });
    b += E(x1, 384, "ציר המתח מתחיל ב־`220 V`. בשטח הערכים לא ידועים", { size: 13, cls: "ftm" });
    return svg(398, b, "גרף של מתח הקרקע לפי המרחק מנקודת התקלה: 318 וולט במרחק 5 מטר, 306 וולט במרחק 5.2 מטר ו־274 וולט במרחק 5.8 מטר. צעד של 80 סנטימטר נותן הפרש של 44 וולט בין הרגליים, וצעד של 20 סנטימטר נותן 12 וולט. מודל פשוט להמחשה");
  };

  /* ---- 3 ---- */
  F.c03_zones = function () {
    var x = 176, y = 186, k = 1.16, dl = 41 * k, dv = 141 * k, b = hatch("c03h", "fl", 8);
    b += ci(x, y, dv, "fband2") + ci(x, y, dv, "fl fdash", "stroke-width:2.6") + ci(x, y, dl, "sw-gap") + ci(x, y, dl, "", "fill:url(#c03h)") + ci(x, y, dl, "fl", "stroke-width:3") + ci(x, y, 12, "sw-dot") + bolt(x, y, 0.75);
    b += L(x, y, x, y + dv + 0, "fl") + dim(x, y + 14, x, y + dv);
    b += R(x - 46, y + 92, 92, 24, "sw-gap", 4) + T(x, y + 104, "`DV = 141 cm`", { size: 14, weight: 800 });
    b += dim(x - 13, y, x - dl, y) + R(x - 156, y - 13, 88, 24, "sw-gap", 4) + T(x - 112, y - 1, "`DL = 41 cm`", { size: 14, weight: 800 }) + L(x - 68, y, x - dl, y, "fgrid");
    function row(yy, tx0, ty, h, s) { return P("M388," + yy + " H372 L" + tx0 + "," + ty, "fl") + E(628, yy, h, { size: 16, weight: 800 }) + E(628, yy + 23, s, { size: 14 }); }
    b += row(40, x + 11, y - 7, "חלק חי, `22 kV`", "ממנו מודדים");
    b += row(124, x + 36, y + 8, "עד `DL`: `41 cm`", "תחום העבודה במתקן חי");
    b += row(208, x + 108, y + 40, "מ־`DL` עד `DV`: `141 cm`", "תחום הקרבה");
    b += E(628, 292, "מעבר ל־`DV`", { size: 16, weight: 800 }) + E(628, 315, "מחוץ לתחום הקרבה", { size: 14 });
    b += E(628, 350, "הרדיוסים מצוירים זה מול זה בקנה מידה", { size: 13, cls: "ftm" });
    return svg(366, b, "שני רדיוסים סביב חלק חי במתח 22 קילו־וולט. עד DL, 41 סנטימטר, תחום העבודה במתקן חי. מ־DL ועד DV, 141 סנטימטר, תחום הקרבה");
  };
  F.c03_reach = function () {
    var x0 = 26, k = 1.4, g = 290, b = "", ft = x0 + 200 * k, h = ft - 65 * k, t = h - 30 * k, ya = 108, z = 52, dl = x0 + 41 * k, dv = x0 + 141 * k;
    b += hatch("c03r", "fl", 9) + R(x0, z, dv - x0, g - z, "fband2", 0) + R(x0, z, dl - x0, g - z, "sw-gap", 0) + '<rect x="' + x0 + '" y="' + z + '" width="' + (dl - x0) + '" height="' + (g - z) + '" style="fill:url(#c03r);fill-opacity:.55"/>';
    b += L(dl, z - 4, dl, g, "fl") + L(dv, z - 4, dv, g, "fl fdash").replace("/>", ' style="stroke-width:2.6"/>');
    b += T(dl + 4, 37, "`DL = 41 cm`", { size: 14, weight: 800 }) + T(dv, 37, "`DV = 141 cm`", { size: 14, weight: 800 });
    b += S(14, 13, "פס צבירה `22 kV`", { size: 14, weight: 700 }) + bolt(132, 14, 0.9);
    b += L(4, g, 356, g, "fl") + R(x0 - 12, 25, 12, g - 43, "sw-dot", 0);
    b += man(ft, g, 225, { hand: [h, ya] });
    b += '<rect x="' + t + '" y="' + (ya - 7) + '" width="' + (h - t) + '" height="14" rx="3" class="fy"/>' + L(t, ya - 7, t, ya + 7, "sw-b");
    b += T((dl + dv) / 2, 70, "תחום הקרבה", { size: 14, weight: 700 });
    function sp(a, c, y, s, w) { return dim(a, y, c, y) + R((a + c) / 2 - w / 2, y - 12, w, 24, "sw-gap", 3) + T((a + c) / 2, y, s, { size: 16, weight: 800 }); }
    b += L(t, ya + 8, t, 200, "fgrid") + L(h, ya + 8, h, 200, "fgrid");
    b += T((t + h) / 2, 131, "פנס", { size: 14 }) + T(250, 131, "יד", { size: 14 });
    b += sp(x0, t, 152, "`105 cm`", 66) + dim(t, 152, h, 152) + T((t + h) / 2, 171, "`30`", { size: 15, weight: 800 }) + dim(h, 152, ft - 24, 152).replace('marker-end="url(#ah)"', "") + T(250, 171, "`65`", { size: 15, weight: 800 });
    b += L(x0, g, x0, g + 36, "fgrid") + L(ft, g, ft, g + 36, "fgrid") + sp(x0, ft, g + 24, "`200 cm` עד כפות הרגליים", 192);
    b += T(180, g + 56, "`200 - 65 - 30 = 105 cm`", { size: 17, weight: 800 }) + T(180, g + 80, "הרגליים מחוץ לתחום. קצה הפנס בתוכו", { size: 15, weight: 700 }) + T(180, g + 102, "מרחקים אופקיים בקנה מידה, להמחשה", { size: 13 });
    return fit(g + 114, b, "מודדים מקצה הכלי. כפות הרגליים של דנה במרחק 200 סנטימטר מפס הצבירה, מעבר ל־DV שהוא 141. היד המושטת מוסיפה 65 והפנס עוד 30, ולכן קצה הפנס במרחק 105 סנטימטר: גדול מ־DL, שהוא 41, וקטן מ־DV. דנה נמצאת בתחום הקרבה");
  };

  /* ---- 4 ---- */
  F.c04_symbols = function () {
    var b = "", w = 151, h = 168;
    function st(fn, x, y) { return L(x + 34, y - 42, x + 34, y + 42, "fl") + fn(x + 34, y, true) + L(x - 34, y - 42, x - 34, y - 13) + L(x - 34, y + 13, x - 34, y + 42) + fn(x - 34, y, false) + T(x + 34, y + 56, "סגור", { size: 13 }) + T(x - 34, y + 56, "פתוח", { size: 13 }); }
    var c = [
      ["מפסק", "`Q0`", function (x, y) { return st(cb, x, y); }],
      ["מנתק", "`Q1`", function (x, y) { return st(ds, x, y); }],
      ["מנתק עומס", "`J05`", function (x, y) { return st(lbs, x, y); }],
      ["נתיך", "`63 A`, `J05`", function (x, y) { return R(x - 8, y - 20, 16, 40, "sw-sym", 0) + L(x, y - 42, x, y + 42, "fl"); }],
      ["מקצר הארקה", "`Q8`", function (x, y) { return L(x, y - 42, x, y - 16, "fl") + L(x - 8, y - 16, x + 8, y - 16, "sw-b") + ci(x, y + 12, 3, "sw-dot") + L(x, y + 12, x - 17, y - 11, "sw-b") + L(x, y + 12, x, y + 26, "fl") + earth(x, y + 27) + T(x, y + 56, "פתוח", { size: 13 }); }],
      ["שנאי", "`T1`", function (x, y) { return L(x, y - 42, x, y + 42, "fl") + ci(x, y - 10, 17, "sw-sym") + ci(x, y + 10, 17, "sw-gap") + ci(x, y - 10, 17, "sw-sym nofill") + ci(x, y + 10, 17, "sw-sym nofill"); }],
      ["משנה זרם", "`75/1`", function (x, y) { return L(x, y - 42, x, y + 42, "fl") + ct(x, y, "fl"); }]
    ];
    c.forEach(function (d, i) {
      var x = W - 5 - w - (i % 4) * (w + 8), y = 5 + Math.floor(i / 4) * (h + 26), m = x + w / 2;
      b += R(x, y, w, h + 18, "fb") + T(m, y + 18, d[0], { size: 16, weight: 800 }) + T(m, y + 38, d[1], { size: 14, cls: "ftm" }) + d[2](m, y + 102);
    });
    b += T(80, 292, "במפסק:\nקו לאורך = סגור\nקו לרוחב = פתוח", { size: 15, weight: 700, lh: 24 });
    return svg(391, b, "מקרא הסמלים של הקורס: מפסק הוא ריבוע על הקו, עם קו לאורכו כשהוא סגור וקו לרוחבו כשהוא פתוח. מנתק הוא להב מול קו קצר. מנתק עומס דומה למנתק, עם עיגול קטן במגע. נתיך הוא מלבן צר שהקו עובר בו. מקצר הארקה הוא להב שמוביל לסימן אדמה. שנאי הוא שני עיגולים חופפים. משנה זרם הוא עיגול קטן על הקו");
  };
  F.c04_j03 = function () {
    var x = 290, b = "", s = 15;
    b += L(120, 42, 460, 42, "sw-live bus") + E(632, 34, "פס צבירה `22 kV`", { size: s, weight: 800 }) + E(632, 54, "ממנו מגיע המתח", { size: 13, cls: "ftm" });
    b += live(x, 42, x, 368);
    b += ds(x, 100, true) + cb(x, 170, true) + ct(x, 226) + esL(x, 280, false) + tx(x, 386, 19) + live(x, 416, x, 448);
    function lab(y, h, sub) { return E(632, y - 10, h, { size: s, weight: 800 }) + E(632, y + 11, sub, { size: 13 }); }
    b += lab(100, "`Q1` מנתק, סגור", "ייתן מרווח ניתוק כשייפתח") + lab(170, "`Q0` מפסק, סגור", "מפסיק את הזרם") + lab(226, "משנה זרם `75/1`", "ההגנה מודדת כאן") + lab(332, "כבל", "משדה `J03` אל השנאי") + lab(386, "`T1`, `1600 kVA`", "`22/0.4 kV`");
    [[100, 318], [170, 312], [226, 322], [332, 300], [386, 318]].forEach(function (p) { b += L(p[1], p[0], 440, p[0], "fgrid"); });
    b += T(152, 288, "`Q8` מקצר,\nפתוח", { size: s, weight: 800 });
    b += P("M84,186 H72 V364 H84", "fl") + L(84, 186, x - 20, 186, "fgrid") + L(84, 364, x - 20, 364, "fgrid") + T(128, 222, "כש־`Q8` סגור\nהוא מאריק\nאת הקטע הזה", { size: 14 });
    b += P("M84,30 H72 V82 H84", "fl") + L(84, 82, x - 14, 82, "fgrid") + T(160, 66, "חי גם כש־`Q1` פתוח", { size: 14, weight: 700 });
    b += T(x, 462, "אל צד `400 V`", { size: 14 });
    return svg(476, b, "תרשים חד־קווי של שדה J03, מלמעלה למטה: פס צבירה 22 קילו־וולט, מנתק Q1 סגור, מפסק Q0 סגור, משנה זרם 75 ל־1, מקצר Q8 פתוח שמחובר בין Q0 לבין השנאי, כבל, ושנאי T1 בהספק 1600 קילו־וולט־אמפר. Q8 יכול להאריק את הכבל ואת הצד הגבוה של השנאי, ולא את פס הצבירה");
  };

  /* ---- 5 ---- */
  F.c05_impedance = function () {
    var y = 84, b = "";
    b += T(W / 2, 18, "מסלול הזרם ברגע הקצר, מחושב בצד `400 V`", { size: 15, weight: 700 });
    b += L(80, y, 584, y, "sw-live") + ci(584, y, 21, "sw-sym") + P("M572," + y + " q6,-13 12,0 q6,13 12,0", "sw-b") + T(584, y - 36, "מקור", { size: 14 });
    b += R(420, y - 15, 78, 30, "sw-sym", 0) + T(459, y - 30, "רשת", { size: 15, weight: 800 }) + T(459, y + 34, "`0.46 mΩ`", { size: 16, weight: 800 });
    b += R(210, y - 15, 130, 30, "sw-sym", 0) + T(275, y - 30, "שנאי `T1`", { size: 15, weight: 800 }) + T(275, y + 34, "`6.00 mΩ`", { size: 16, weight: 800 });
    b += P("M80," + y + " V144 H584 V" + (y + 21), "sw-live") + bolt(80, y + 4, 1.5) + T(80, y - 34, "קצר בהדקי\n`T1`", { size: 14, weight: 700 });
    b += A(400, y - 22, 360, y - 22) ;
    var w = 580, n = w * 0.46 / 6.46, r = 610;
    b += T(W / 2, 190, "חלקו של כל אחד בסכום: `6.46 mΩ`", { size: 15, weight: 700 });
    b += R(r - n, 208, n, 42, "fy", 0) + "<g>" + R(r - w, 208, w - n, 42, "fb2", 0).replace("/>", ' style="stroke:var(--text)"/>') + "</g>" + T(r - n - (w - n) / 2, 229, "שנאי `6.00 mΩ`", { size: 16, weight: 800 });
    b += E(r, 268, "רשת `0.46 mΩ`, כ־`7%`", { size: 15, weight: 800 }) + S(r - w, 268, "כמעט כל ההגבלה באה מהשנאי", { size: 14 });
    return svg(286, b, "מעגל שקול של קצר בהדקי T1: מקור, עכבת הרשת 0.46 מיליאוהם ועכבת השנאי 6.00 מיליאוהם, בזו אחר זו. הסכום 6.46 מיליאוהם, וחלקה של הרשת בו הוא כ־7 אחוזים");
  };
  F.c05_parallel = function () {
    var b = "", w = 352, ph = 184, D = [["שני הראשיים", 1, 1, 0, "35.8 kA"], ["ראשי אחד והמקשר", 1, 0, 1, "35.8 kA"], ["שלושתם", 1, 1, 1, "66.8 kA"]];
    D.forEach(function (d, i) {
      var x = 4, y = 4 + i * (ph + 8), a = x + 152, c = x + 54, m = x + 103, u = 283, bb = y + 140;    // T1 on the right, T2 on the left; the words to their right
      b += R(x, y, w, ph, "fb").replace("/>", i === 2 ? ' style="stroke:var(--text);stroke-width:3"/>' : "/>");
      b += L(x + 14, y + 16, x + 192, y + 16, "sw-live bus") + T(m, y + 33, "`22 kV`", { size: 13 });
      [[a, "T1", d[1], "Q2"], [c, "T2", d[2], "ראשי"]].forEach(function (z, j) {
        b += live(z[0], y + 16, z[0], y + 32) + live(z[0], y + 78, z[0], bb) + tx(z[0], y + 55, 14) + (j ? E(z[0] - 18, y + 55, "`T2`", { size: 14, weight: 800 }) : S(z[0] + 18, y + 55, "`T1`", { size: 14, weight: 800 }));
        b += cb(z[0], y + 103, z[2]) + (j ? S(z[0] + 17, y + 101, "ראשי\n`T2`", { size: 13, weight: 700 }) : S(z[0] + 18, y + 103, "`Q2`", { size: 14, weight: 800 }));
      });
      b += L(a - 24, bb, x + 196, bb, "sw-live bus") + L(x + 10, bb, c + 24, bb, "sw-live bus") + live(c + 24, bb, a - 24, bb) + cbh(m, bb, d[3]);
      b += T(m, bb + 26, "`Q-AB`", { size: 14, weight: 800 }) + T(a + 22, bb + 20, "`A`", { size: 15, weight: 800 }) + T(c - 24, bb + 20, "`B`", { size: 15, weight: 800 });
      b += T(u, y + 24, "סגור:", { size: 13, cls: "ftm" }) + T(u, y + 46, d[0], { size: 15, weight: 800 }) + T(u, y + 88, "קצר בלוח", { size: 14 });
      b += i === 2 ? G.box(u - 62, y + 102, 124, 34, q("`" + d[4] + "`"), "fy", { size: 20, weight: 800 }) : R(u - 62, y + 102, 124, 34, "fb2") + T(u, y + 119, "`" + d[4] + "`", { size: 20, weight: 800 });
      b += T(u, y + 154, i === 2 ? "גדול מ־`50 kA`" : "קטן מ־`50 kA`", { size: 15, weight: 700 });
    });
    b += T(180, 594, "קו לאורך הזרם במפסק = סגור. קו לרוחב הזרם = פתוח", { size: 13 });
    return fit(606, b, "שלושה מצבים של T1, T2 והמקשר Q-AB. שני הראשיים סגורים: כל שנאי מזין את הלוח שלו, וקצר בלוח 35.8 קילו־אמפר. ראשי אחד והמקשר סגורים: שנאי אחד מזין את שני הלוחות, 35.8 קילו־אמפר. שלושתם סגורים: עבודה במקביל, 66.8 קילו־אמפר, יותר מ־50 קילו־אמפר שהלוחות בנויים לשאת");
  };

  /* ---- 6 ---- */
  F.c06_arc = function () {
    var x0 = 60, y = 244, k = 16.5, am = 62, b = "", t, p = [], q2 = [];   // k px per ms, x0 = a natural zero; contacts part 4 ms later
    function sx(v) { return x0 + v * k; }
    function wv(v) { return (y - am * Math.sin(Math.PI * v / 10)).toFixed(1); }
    for (t = 0; t <= 4; t += 0.25) p.push(sx(t).toFixed(1) + "," + wv(t));
    for (t = 4; t <= 20; t += 0.25) q2.push(sx(t).toFixed(1) + "," + wv(t));
    b += R(sx(4), 156, 20 * k, 178, "fband2", 0);
    b += L(40, y, 624, y, "fax") + P("M" + p.join(" L"), "fs1") + P("M" + q2.join(" L"), "fs2") + L(sx(20), y, 600, y, "fs1");
    b += L(sx(4), 150, sx(4), 336, "fl fdash");
    b += ci(sx(10), y, 7, "fdot") + ci(sx(20), y, 7, "fdot");
    function con(x, gap, arc, h, s) {
      var c = 72, r = R(x - 60, 6, 120, 134, "fb") + R(x - 7, 14, 14, c - gap / 2 - 14, "sw-dot", 0) + R(x - 20, c - gap / 2 - 9, 40, 9, "sw-dot", 1) + R(x - 20, c + gap / 2, 40, 9, "sw-dot", 1) + R(x - 7, c + gap / 2, 14, 104 - c - gap / 2, "sw-dot", 0);
      if (arc) r += [-10, 0, 10].map(function (d) { var a = c - gap / 2, g = gap / 4; return pa("M" + (x + d) + "," + a + " l5," + g + " l-9," + g + " l9," + g + " l-5," + g, "", "fill:none;stroke:var(--accent);stroke-width:3.4") ; }).join("");
      return r + T(x, 118, h, { size: 14, weight: 800 }) + (s ? "" : "");
    }
    b += con(84, 0, 0, "סגור") + con(272, 24, 1, "קשת") + con(500, 32, 0, "כבוי");
    b += A(272, 142, 262, 170) ;
    b += T(sx(10) + 4, 206, "מעבר באפס 1", { size: 14, weight: 700 }).replace('text-anchor="middle"', 'text-anchor="end"') + T(sx(20) + 4, 206, "מעבר באפס 2", { size: 14, weight: 700 }).replace('text-anchor="middle"', 'text-anchor="end"');
    b += L(sx(10) + 6, 214, sx(10) + 1, 235) + L(sx(20) + 6, 214, sx(20) + 1, 235);
    b += E(sx(10) - 4, 266, "הקשת\nנדלקת שוב", { size: 14 }) + S(sx(20) + 16, 266, "הקשת לא חזרה,\nוהזרם נפסק", { size: 14 });
    b += dim(sx(10), 288, sx(20), 288).replace(/288/g, "318") + R(sx(15) - 34, 307, 68, 22, "sw-gap", 3) + T(sx(15), 318, "`10 ms`", { size: 15, weight: 800 });
    b += dim(sx(4), 352, sx(24), 352) + R(sx(14) - 106, 341, 212, 22, "sw-gap", 3) + T(sx(14), 352, "עד `20 ms` מרגע ההיפרדות", { size: 15, weight: 800 }) + L(sx(24), 334, sx(24), 358, "fl fdash");
    b += E(sx(4) - 5, 334, "המגעים\nנפרדים", { size: 14, weight: 700 }) + S(44, 170, "זרם", { size: 14, weight: 700 });
    b += E(624, 380, "להמחשה. הזמן מתקדם משמאל לימין", { size: 13, cls: "ftm" });
    return svg(394, b, "זרם חילופין וכיבוי קשת. המגעים נפרדים והזרם ממשיך דרך קשת. הזרם עובר באפס כל 10 אלפיות שנייה. במעבר הראשון הקשת נדלקת שוב, ובמעבר השני היא לא חוזרת והזרם נפסק. בחלון של 20 אלפיות שנייה מרגע ההיפרדות יש רק שני מעברים באפס");
  };
  F.c06_vacuum = function () {
    var x = 236, b = hatch("c06m", "fl", 7);
    b += T(x, 16, "חתך בתא ואקום, ברגע ההיפרדות", { size: 15, weight: 700 });
    // shell: insulating cylinder with metal end plates
    b += R(x - 92, 58, 184, 220, "fb2", 0) + R(x - 92, 58, 16, 220, "sw-sym", 0) + R(x + 76, 58, 16, 220, "sw-sym", 0) + R(x - 96, 48, 192, 12, "sw-dot", 0) + R(x - 96, 276, 78, 12, "sw-dot", 0) + R(x + 18, 276, 78, 12, "sw-dot", 0);
    // fixed (top) and moving (bottom) contacts
    b += R(x - 10, 30, 20, 104, "sw-sym", 0) + R(x - 36, 126, 72, 18, "sw-sym", 2) + R(x - 36, 172, 72, 18, "sw-sym", 2) + R(x - 10, 190, 20, 128, "sw-sym", 0);
    [[x - 10, 30, 20, 104], [x - 36, 126, 72, 18], [x - 36, 172, 72, 18], [x - 10, 190, 20, 128]].forEach(function (r) { b += '<rect x="' + r[0] + '" y="' + r[1] + '" width="' + r[2] + '" height="' + r[3] + '" style="fill:url(#c06m);fill-opacity:.7"/>'; });
    [-20, 0, 20].forEach(function (d) { b += pa("M" + (x + d) + ",144 l5,7 l-9,7 l9,7 l-5,7", "", "fill:none;stroke:var(--accent);stroke-width:3.6"); });
    // bellows
    var z1 = "M" + (x - 18) + ",276", z2 = "M" + (x + 18) + ",276"; for (var i = 0; i < 5; i++) { z1 += " l-10,-6 l10,-6"; z2 += " l10,-6 l-10,-6"; }
    b += pa(z1 + " L" + (x - 10) + ",212", "sw-b") + pa(z2 + " L" + (x + 10) + ",212", "sw-b") + A(x + 28, 296, x + 28, 322) ;
    b += T(x, 340, "תנועת הפתיחה", { size: 14 });
    function lab(yy, fx, fy, h, s) { return P("M440," + yy + " H400 L" + fx + "," + fy, "fl") + E(632, yy, h, { size: 16, weight: 800 }) + (s ? E(632, yy + 22, s, { size: 14 }) : ""); }
    b += lab(66, x + 92, 80, "גליל אטום", "כמעט אין בו גז") + lab(128, x + 37, 133, "מגע קבוע") + lab(168, x + 24, 158, "קשת באדי המתכת", "נעלמת במעבר באפס") + lab(222, x + 11, 202, "מגע נע", "נפרד למרחק קטן") + lab(282, x + 28, 252, "מפוח מתכת דק", "תנועה בלי לפגוע באטימות");
    b += T(66, 130, "מבחוץ\nלא רואים\nאם האטימות\nנפגעה", { size: 14, weight: 700 });
    return svg(356, b, "חתך בתא ואקום: גליל אטום, ובתוכו מגע קבוע למעלה ומגע נע למטה. ביניהם קשת שמתקיימת באדי המתכת של המגעים ונעלמת במעבר באפס. מפוח מתכת דק מאפשר למגע לנוע בלי לפגוע באטימות. מבחוץ לא רואים אם האטימות נפגעה");
  };

  /* ---- 7 ---- */
  F.c07_compartments = function () {
    var x = 318, b = "", X = 218, Wd = 160;
    b += R(X, 30, Wd + 72, 400, "fb", 0).replace("/>", ' style="stroke:var(--text);stroke-width:3"/>');
    b += R(X + Wd, 30, 72, 262, "fb2", 0) + L(X, 162, X + Wd, 162, "sw-b") + L(X, 272, X + Wd, 272, "sw-b") + L(X + Wd, 30, X + Wd, 292, "sw-b") + L(X + Wd, 292, X + Wd + 72, 292, "sw-b");
    b += T(334, 14, "חתך צד של שדה `J04`", { size: 15, weight: 700 });
    b += [x - 40, x, x + 40].map(function (v) { return ci(v, 58, 9, "sw-dot"); }).join("");
    b += live(x, 58, x, 446) + ds(x, 112, true) + E(x - 24, 112, "`Q1`", { size: 15, weight: 800 }) + cb(x, 218, true) + E(x - 20, 218, "`Q0`", { size: 15, weight: 800 });
    b += ct(x, 300) + esL(x, 340, false) + T(x - 42, 366, "`Q8`", { size: 15, weight: 800 });
    b += pa("M" + (x - 13) + ",372 L" + (x + 13) + ",372 L" + (x + 5) + ",412 L" + (x - 5) + ",412 Z", "sw-sym") + live(x, 372, x, 412) + S(x + 18, 392, "סופית", { size: 14 }) + S(x + 28, 318, "משנה זרם", { size: 13 });
    b += R(X + Wd + 14, 60, 44, 34, "sw-sym", 3) + T(X + Wd + 36, 77, "הגנה", { size: 13 }) + ci(X + Wd + 24, 116, 6, "sw-sym") + ci(X + Wd + 48, 116, 6, "sw-sym") + pa("M" + (X + Wd + 36) + ",94 V240 M" + (X + Wd + 24) + ",122 V170 H" + (X + Wd + 48) + " V122", "fl fdash");
    function lab(y, h, s, v) { return E(204, y - 24, h, { size: 16, weight: 800 }) + E(204, y, s, { size: 14 }) + E(204, y + 24, "מתח: " + v, { size: 14, weight: 700 }); }
    b += lab(96, "תא פסים, למעלה", "פס הצבירה ומגעי `Q1`", "מ־`J01`, תמיד בשגרה") + lab(218, "תא מיתוג, באמצע", "המפסק `Q0`", "מהפס, דרך `Q1`") + lab(350, "תא כבלים, למטה", "סופיות, משני זרם ו־`Q8`", "מהפס, או מ־`T2`");
    b += E(632, 110, "תא פיקוד,\nבחזית", { size: 16, weight: 800 }) + E(632, 162, "הגנה, מחוונים\nוחיווט", { size: 14 }) + E(632, 206, "מתח:\n`110 V DC`", { size: 14, weight: 700 });
    b += S(502, 344, "חזית השדה", { size: 14, cls: "ftm" }) + A(494, 344, 458, 344);
    b += L(150, 430, 540, 430, "fl") + live(x, 430, x, 456) + S(x + 12, 448, "כבל אל `T2`", { size: 14, weight: 700 });
    return svg(464, b, "חתך צד של שדה J04 עם ארבעה תאים מופרדים במחיצות. למעלה תא הפסים, עם פס הצבירה ומגעי Q1, שמקבל מתח מ־J01. באמצע תא המיתוג, עם המפסק Q0, שמקבל מתח מהפס דרך Q1. למטה תא הכבלים, עם סופיות, משני זרם ומקצר Q8, שיכול לקבל מתח מהפס או מ־T2. בחזית תא הפיקוד, עם הגנה, מחוונים וחיווט, במתח 110 וולט זרם ישר");
  };
  F.c07_shutter = function () {
    var b = "";
    function panel(X, out) {
      var r = R(X, 34, 306, 262, "fb"), k = X + 112, t = out ? X + 206 : X + 128;       // k: wall with the fixed contacts, t: truck
      r += T(X + 153, 16, out ? "העגלה נשלפה" : "העגלה בפנים", { size: 16, weight: 800 });
      r += R(k - 6, 34, 12, 262, "sw-dot", 0) + R(k - 9, 88, 18, 34, "sw-gap", 0) + R(k - 9, 208, 18, 34, "sw-gap", 0);
      r += live(X + 40, 105, k + 4, 105) + live(X + 40, 44, X + 40, 105) + ci(X + 40, 50, 9, "sw-dot") + S(X + 54, 52, "פס חי", { size: 14, weight: 700 });
      r += (out ? dead : live)(X + 40, 225, k + 4, 225) + (out ? dead : live)(X + 40, 225, X + 40, 290) + S(X + 48, 270, "כבל", { size: 14 });
      r += T(X + 74, 148, "מגע\nקבוע", { size: 13 }) + A(X + 84, 130, X + 98, 112);
      if (out) r += R(k + 8, 80, 10, 50, "fy", 1) + "<g>" + R(k + 8, 200, 10, 50, "fy", 1) + "</g>" + T(k + 46, 165, "תריס\nסגור", { size: 15, weight: 800 }) + L(k + 30, 144, k + 15, 128) + L(k + 30, 184, k + 15, 202);
      else r += R(k + 8, 44, 10, 36, "fy", 1) + "<g>" + R(k + 8, 256, 10, 34, "fy", 1) + "</g>" + S(k + 26, 54, "תריס פתוח", { size: 14 });
      // truck
      var cl = out ? "sw-dead" : "sw-live";
      r += R(t + 14, 78, 74, 180, "fb2", 3).replace("/>", ' style="stroke:var(--text);stroke-width:2"/>') + ci(t + 32, 266, 8, "sw-sym") + ci(t + 70, 266, 8, "sw-sym");
      r += L(t - 12, 105, t + 50, 105, cl) + L(t - 12, 225, t + 50, 225, cl) + L(t + 50, 105, t + 50, 225, cl) + cb(t + 50, 165, !out);
      r += pa("M" + (t - 12) + ",98 h8 v14 h-8 M" + (t - 12) + ",218 h8 v14 h-8", "sw-b");
      if (out) r += A(t - 4, 290, t + 76, 290);
      return r;
    }
    b += panel(331, false) + panel(3, true);
    b += T(484, 318, "המפסק מחובר לפס ולכבל", { size: 14 }) + T(156, 318, "מאחורי התריס העליון נשאר מגע חי", { size: 14, weight: 700 });
    b += live(610, 346, 580, 346) + E(572, 346, "חי", { size: 14 }) + dead(520, 346, 490, 346) + E(482, 346, "מנותק מהפס. מכבל עדיין יכול להגיע מתח", { size: 14 });
    return svg(362, b, "מפסק נשלף על עגלה, בשני מצבים. מימין העגלה בפנים: התריסים פתוחים, והמפסק מחובר לפס החי ולכבל. משמאל העגלה נשלפה: נוצר מרווח ניתוק, ושני תריסים סגורים מול המגעים הקבועים. המגע העליון נשאר מחובר לפס חי");
  };

  /* ---- 8 ---- */
  F.c08_dyn11 = function () {
    var b = "", x = 500, i, cx = 160, cy = 166, r = 112;
    b += T(x, 18, "איך מחוברים הליפופים", { size: 15, weight: 700 }) + T(cx, 18, "הזווית, כמו בשעון", { size: 15, weight: 700 });
    b += L(x, 36, x, 60, "sw-live") + ci(x, 108, 50, "sw-sym") + ci(x, 184, 50, "sw-sym nofill") + L(x, 234, x, 258, "sw-live");
    b += pa("M" + x + ",76 L" + (x + 24) + ",118 H" + (x - 24) + " Z", "sw-b");
    b += pa("M" + x + ",190 V214 M" + x + ",190 L" + (x - 24) + ",174 M" + x + ",190 L" + (x + 24) + ",174", "sw-b") + ci(x, 190, 4.5, "fdot") + L(x, 190, x + 92, 190, "fl");
    b += E(436, 98, "`D`: משולש", { size: 16, weight: 800 }) + E(436, 120, "הצד הגבוה", { size: 14 }) + E(436, 178, "`y`: כוכב", { size: 16, weight: 800 }) + E(436, 200, "הצד הנמוך", { size: 14 });
    b += T(594, 166, "`n`", { size: 17, weight: 800 }) + T(592, 216, "מוליך\nהאפס", { size: 14 });
    b += ci(cx, cy, r, "fb") + ci(cx, cy, 4, "sw-dot");
    for (i = 1; i <= 12; i++) { var a = i * Math.PI / 6; b += T((cx + (r - 15) * Math.sin(a)).toFixed(1), (cy - (r - 15) * Math.cos(a)).toFixed(1), "`" + i + "`", { size: 15, weight: i > 10 ? 800 : 400, cls: i > 10 ? "ft" : "ftm" }); }
    b += '<line x1="160" y1="166" x2="160" y2="87" class="fs2" marker-end="url(#ah)"/>' + '<line x1="160" y1="166" x2="' + (cx - 78 * 0.5) + '" y2="' + (cy - 78 * 0.866).toFixed(1) + '" class="fs1" style="stroke-dasharray:8 4" marker-end="url(#ah)"/>';
    b += pa("M160,118 A48,48 0 0 0 136,124.4", "fl") + S(172, 128, "גבוה", { size: 14, weight: 700 }) + E(116, 140, "נמוך", { size: 14, weight: 700 });
    b += "";
    b += T(cx, 298, "בשעה 11 הצד הנמוך\nמקדים את הגבוה ב־`30°`", { size: 14, weight: 700 }) + T(x, 288, "`D` `y` `n` `11`".replace(/` `/g, ""), { size: 22, weight: 800 });
    return svg(324, b, "פירוש Dyn11. האות D: הצד הגבוה מחובר במשולש. y: הצד הנמוך מחובר בכוכב. n: נקודת הכוכב יוצאת החוצה וממנה מתחיל מוליך האפס. 11: בשעון, הצד הגבוה בשעה 12 והצד הנמוך בשעה 11, כלומר הצד הנמוך מקדים ב־30 מעלות");
  };
  F.c08_conservator = function () {
    var b = "", oil = "fill:var(--cat6);fill-opacity:.32;stroke:none", y0 = 216, y1 = 404, i;
    // main tank, full of oil
    b += R(196, y0, 236, y1 - y0, "sw-gap", 4) + '<rect x="196" y="' + y0 + '" width="236" height="' + (y1 - y0) + '" rx="4" style="' + oil + '"/>' + R(196, y0, 236, y1 - y0, "sw-sym nofill", 4).replace("/>", ' style="stroke-width:3"/>') + R(186, y0 - 8, 256, 9, "sw-dot", 1);
    // core and three winding pairs
    b += R(222, 262, 184, 16, "sw-dot", 0) + R(222, 366, 184, 16, "sw-dot", 0);
    [244, 314, 384].forEach(function (x) { b += R(x - 9, 270, 18, 104, "sw-dot", 0) + R(x - 24, 284, 48, 76, "sw-sym", 3); for (i = 0; i < 6; i++) b += L(x - 24, 292 + i * 12, x + 24, 292 + i * 12, "fl"); });
    // radiators
    b += R(150, 236, 46, 8, "sw-sym", 0) + R(150, 374, 46, 8, "sw-sym", 0); for (i = 0; i < 4; i++) b += R(150 + i * 10, 232, 6, 154, "sw-sym", 2);
    // bushings
    [214, 236, 258].forEach(function (x) { b += pa("M" + (x - 7) + "," + (y0 - 8) + " L" + (x - 4) + ",164 H" + (x + 4) + " L" + (x + 7) + "," + (y0 - 8) + " Z", "sw-sym") + L(x - 9, 178, x + 9, 178, "sw-b") + L(x - 9, 190, x + 9, 190, "sw-b") + L(x, 164, x, 152, "sw-live"); });
    [342, 358, 374, 390].forEach(function (x) { b += pa("M" + (x - 5) + "," + (y0 - 8) + " V194 H" + (x + 5) + " V" + (y0 - 8) + " Z", "sw-sym"); });
    b += T(382, 180, "`400 V`", { size: 14 });
    // conservator, half full
    b += R(330, 44, 176, 74, "sw-gap", 20) + '<clipPath id="c08c"><rect x="330" y="44" width="176" height="74" rx="20"/></clipPath><rect x="330" y="84" width="176" height="34" clip-path="url(#c08c)" style="' + oil + '"/>' + L(331, 84, 505, 84, "fl") + R(330, 44, 176, 74, "sw-sym nofill", 20).replace("/>", ' style="stroke-width:3"/>');
    b += T(418, 65, "אוויר", { size: 13 }) + T(410, 102, "שמן", { size: 13 });
    // level gauge
    b += R(348, 54, 12, 54, "sw-sym", 5) + R(350, 84, 8, 22, "fy", 3);
    // pipe with the Buchholz relay
    b += pa("M300,212 V176 L372,150 V116", "", "fill:none;stroke:var(--text);stroke-width:14") + pa("M300,216 V176 L372,150 V112", "", "fill:none;stroke:var(--surface);stroke-width:9") + pa("M300,216 V176 L372,150 V112", "", "fill:none;stroke:var(--cat6);stroke-opacity:.32;stroke-width:9");
    b += '<g transform="rotate(-20 336 163)">' + R(320, 149, 32, 28, "fy", 3) + ci(336, 163, 7, "sw-sym") + "</g>";
    // breather: from the air space, down to the silica gel container
    b += pa("M480,56 V34 H540 V182", "", "fill:none;stroke:var(--text);stroke-width:5") + R(524, 182, 32, 64, "sw-sym", 5);
    for (i = 0; i < 12; i++) b += ci(532 + (i % 3) * 8, 194 + Math.floor(i / 3) * 12, 3.4, "sw-dot");
    b += A(540, 276, 540, 250);
    // pressure relief
    b += pa("M412," + (y0 - 8) + " V196 H404 V190 H428 V196 H420 V" + (y0 - 8) + " Z", "sw-sym");
    // labels
    var B = { size: 15, weight: 800 };
    b += E(320, 22, "מיכל אצירה (מיכל התפשטות)", { size: 15, weight: 800 }) + P("M322,22 H362 L374,44", "fl");
    b += E(302, 60, "מד מפלס: קוראים יחד\nעם הטמפרטורה", { size: 14 }) + L(306, 62, 347, 74);
    b += E(286, 122, "ממסר בוכהולץ, בצינור", { size: 15, weight: 800 }) + L(290, 126, 324, 152);
    b += E(632, 300, "מייבש אוויר", { size: 15, weight: 800 }) + E(632, 322, "עם סיליקה ג׳ל:\nהאוויר נכנס דרכו", { size: 14 }).replace(/y="[\d.]+"/, 'y="322"');
    b += S(556, 74, "קר: יורד\nחם: עולה", { size: 14 }) + dim(518, 68, 518, 100);
    b += S(446, 164, "שחרור\nלחץ", { size: 14 }) + L(444, 172, 426, 188);
    b += E(140, 300, "גוף קירור", { size: 14 }) + E(200, 160, "חיבורים `22 kV`", { size: 14 });
    b += P("M450,372 H400", "fl") + S(454, 372, "ליבה וליפופים", { size: 14 }) + P("M450,398 H424", "fl") + S(454, 398, "המכל הראשי, מלא שמן", { size: 14 });
    return svg(418, b, "חתך סכמטי של שנאי שמן כמו T1 ו־T2. המכל הראשי מלא שמן, ובתוכו ליבה וליפופים. מעליו מיכל אצירה, שנקרא גם מיכל התפשטות: המפלס בו עולה כשהשמן חם ויורד כשהוא קר, ומד המפלס מראה את הגובה. בצינור שבין שני המכלים יושב ממסר בוכהולץ. מייבש אוויר עם סיליקה ג׳ל מחובר לחלל האוויר של מיכל האצירה. על המכל הראשי שחרור לחץ");
  };

  /* ---- 9 ---- */
  F.c09_layers = function () {
    var x = 158, y = 176, b = hatch("c09i", "fgrid", 9), i;
    b += ci(x, y, 150, "sw-dot", "fill:var(--ctl)") + ci(x, y, 130, "sw-gap");
    for (i = 0; i < 36; i++) { var a = i * Math.PI / 18; b += ci((x + 122 * Math.cos(a)).toFixed(1), (y + 122 * Math.sin(a)).toFixed(1), 6.4, "sw-sym"); }
    b += ci(x, y, 113, "sw-dot") + ci(x, y, 103, "sw-gap") + ci(x, y, 103, "", "fill:url(#c09i)") + ci(x, y, 52, "sw-dot") + ci(x, y, 42, "", "fill:var(--accent);stroke:var(--text);stroke-width:1");
    [[0, 0], [22, 0], [-22, 0], [11, 19], [-11, 19], [11, -19], [-11, -19]].forEach(function (p) { b += ci(x + p[0], y + p[1], 11, "sw-sym nofill"); });
    var D = [["מעטה חיצוני", "עוצר מים ומכות", x + 107, y - 91], ["סיכוך מתכתי מוארק", "אוסף זרם לאדמה", x + 109, y - 55], ["שכבה מוליכה למחצה, חיצונית", "צמודה לבידוד, בלי אוויר", x + 106, y - 18], ["בידוד, למשל `XLPE`", "מחזיק את המתח", x + 78, y + 22], ["שכבה מוליכה למחצה, פנימית", "מחליקה את פני המוליך", x + 38, y + 28], ["מוליך", "מעביר את הזרם", x + 14, y + 32]];
    D.forEach(function (d, k) {
      var yy = 32 + k * 56, l = "M352," + yy + " H334 L" + d[2] + "," + d[3];
      b += pa(l, "", "fill:none;stroke:var(--surface);stroke-width:5") + pa(l, "fl") + ci(d[2], d[3], 4.5, "fdot") + E(632, yy - 9, d[0], { size: 15, weight: 800 }) + E(632, yy + 12, d[1], { size: 14 });
    });
    b += T(x, 346, "חתך לרוחב. העוביים להמחשה", { size: 13, cls: "ftm" });
    return svg(358, b, "חתך לרוחב של כבל מתח גבוה, מבחוץ פנימה: מעטה חיצוני שעוצר מים ומכות, סיכוך מתכתי מוארק שאוסף זרם לאדמה, שכבה מוליכה למחצה חיצונית שצמודה לבידוד, בידוד שמחזיק את המתח, שכבה מוליכה למחצה פנימית שמחליקה את פני המוליך, ומוליך שמעביר את הזרם");
  };
  F.c09_cone = function () {
    var b = "";
    /* longitudinal section. screened cable on the right, bare insulation on the left; e = x of the screen's end */
    function cable(y, cone) {
      var e = 400, r = "", s = [1, -1];
      r += R(60, y - 38, 560, 76, "fb2", 0) + R(24, y - 11, 596, 22, "sw-dot", 0).replace("/>", ' style="fill:var(--accent);stroke:var(--text);stroke-width:1.5"/>');
      if (cone) s.forEach(function (m) { r += pa("M" + e + "," + (y + m * 38) + " H120 L170," + (y + m * 74) + " H440 L470," + (y + m * 46) + " H" + e + " Z", "fband1", "stroke:var(--ctl);stroke-width:1.5"); });
      s.forEach(function (m) {
        r += R(e, m > 0 ? y + 38 : y - 46, 220, 8, "sw-dot", 0);
        if (cone) r += pa("M" + (e + 2) + "," + (y + m * 42) + " C340," + (y + m * 43) + " 310," + (y + m * 52) + " 284," + (y + m * 66), "sw-b", "stroke-width:8;stroke:var(--text)");
        var v = function (x) { return "M" + x + "," + (y + m * 11) + " V" + (y + m * 37); }, d = [440, 480, 520, 560, 600].map(v).join(" ");
        if (cone) d += [[404, 404, 38], [370, 366, 42], [338, 332, 46], [304, 304, 55], [262, 288, 62]].map(function (p) { return " M" + p[0] + "," + (y + m * 11) + " Q" + (p[0] - 3) + "," + (y + m * 34) + " " + p[1] + "," + (y + m * p[2]); }).join("");
        else d += [388, 370, 348, 320, 284].map(function (p, i) { return " M" + p + "," + (y + m * 11) + " C" + p + "," + (y + m * (34 + i * 8)) + " " + (e - 14 - i * 9) + "," + (y + m * (46 + i * 10)) + " " + e + "," + (y + m * 42); }).join("");
        r += P(d, "fl").replace('fill="none"', 'fill="none" style="stroke:var(--link);stroke-width:2.2"');
        if (!cone) r += ci(e - 1, y + m * 42, 9, "", "fill:none;stroke:var(--cat4);stroke-width:3.5");
      });
      return r;
    }
    b += E(632, 16, "הסיכוך נגמר, בלי סופית: השדה מצטופף", { size: 16, weight: 800 }) + cable(110, false);
    b += S(60, 56, "כאן מתחילות\nפריקות", { size: 14, weight: 700 }) + P("M150,60 H300 L388,66", "fl");
    b += E(620, 50, "סיכוך מוארק", { size: 14, weight: 700 }) + S(66, 88, "בידוד", { size: 14 }) + S(66, 178, "מוליך תחת מתח", { size: 14 }) + L(50, 174, 40, 122);
    b += L(8, 204, 632, 204, "fgrid");
    b += E(632, 226, "עם סופית: השדה מתפזר לאורך הקצה", { size: 16, weight: 800 }) + cable(330, true);
    b += S(8, 262, "גוף הסופית:\nמפזר ואוטם", { size: 14, weight: 700 }) + L(96, 270, 176, 276);
    b += E(632, 256, "ממשיך את הסיכוך\nונפתח כמשפך", { size: 14 }) + P("M514,258 H400 L330,284", "fl");
    b += L(20, 436, 50, 436, "fl").replace("/>", ' style="stroke:var(--link);stroke-width:2.2"/>') + S(58, 436, "קווי השדה בין המוליך לסיכוך", { size: 14 }) + E(632, 436, "חתך לאורך, להמחשה", { size: 13, cls: "ftm" });
    return svg(450, b, "חתך לאורך של קצה כבל, פעמיים. למעלה, בלי סופית: בקצה הסיכוך קווי השדה מצטופפים בנקודה אחת, ושם מתחילות פריקות. למטה, עם סופית: גוף הסופית ממשיך את הסיכוך בצורת משפך, וקווי השדה מתפזרים לאורך הקצה");
  };

  Object.assign(C.figPlace, {
    "1.4.1": "c01_boundary",
    "2.3.2": "c02_touch", "2.3.3": "c02_step",
    "3.1.1": "c03_zones", "3.1.3": "c03_reach",
    "4.1.2": "c04_symbols", "4.1.5": "c04_j03",
    "5.3.1": "c05_impedance", "5.5.1": "c05_parallel",
    "6.2.1": "c06_arc", "6.2.3": "c06_vacuum",
    "7.1.1": "c07_compartments", "7.1.3": "c07_shutter",
    "8.1.2": "c08_dyn11", "8.5.1": "c08_conservator",
    "9.1.2": "c09_layers", "9.2.1": "c09_cone"
  });
})();
/* Diagrams for chapters 10-17. Same toolkit and rules as content/figures.js: text and numbers come from the screen each figure sits on.
   Live or fault-carrying conductors are thick and solid, the rest thin or dashed, so colour is never the only cue. */
(function () {
  "use strict";
  var C = window.COURSE, G = C.fig, F = C.figures;
  var W = G.W, T = G.T, R = G.R, box = G.box, A = G.A, L = G.L, P = G.P, svg = G.svg, fit = G.fit, chart = G.chart;

  /* ---------- local helpers ---------- */
  var GAP = "<g></g>";   // .fy darkens the label right after it; this keeps an unrelated label its normal colour
  function n(s) { return "\u2066" + s + "\u2069"; }                       // keep "640 A" in left-to-right order inside Hebrew
  function path(d, cls, w, arrow) { return '<path d="' + d + '" class="' + (cls || "fl") + '" style="fill:none;stroke-width:' + (w || 1.8) + '"' + (arrow ? ' marker-end="url(#ah)"' : "") + "/>"; }
  function hot(d) { return path(d, "fl fhot", 5); }                      // live / fault current
  function thin(d) { return path(d, "fl", 1.8); }
  function dash(d) { return path(d, "fl fdash", 1.8); }
  function tri(x, y, dir, s) {                                           // solid arrowhead for thick lines
    s = s || 9; var p = { l: [[-s, 0], [s, -s], [s, s]], r: [[s, 0], [-s, -s], [-s, s]], u: [[0, -s], [-s, s], [s, s]], d: [[0, s], [-s, -s], [s, -s]] }[dir];
    return '<path d="M' + p.map(function (q) { return (x + q[0]) + "," + (y + q[1]); }).join(" L") + ' z" class="ffire"/>';
  }
  function circ(x, y, r, cls, w) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="' + (cls || "fb") + '"' + (w ? ' style="stroke-width:' + w + '"' : "") + "/>"; }
  function ring(x, y, r) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" class="fl" style="fill:none"/>'; }
  function node(x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="4" class="ft"/>'; }
  function earth(x, y) { return thin("M" + (x - 14) + "," + y + " H" + (x + 14) + " M" + (x - 9) + "," + (y + 6) + " H" + (x + 9) + " M" + (x - 4) + "," + (y + 12) + " H" + (x + 4)); }
  function badge(x, y, s) { return circ(x, y, 13, "fd") + T(x, y + 1, s, { size: 15, weight: 800, cls: "ftw" }); }
  function meter(x, y, s) { return circ(x, y, 20, "fb", 2) + T(x, y + 1, s, { size: 17, weight: 800 }); }
  function bolt(x, y, k) {                                               // fault flash
    k = k || 1; var p = [[2, -20], [-11, 3], [-2, 3], [-6, 20], [11, -4], [2, -4], [8, -20]];
    return '<path d="M' + p.map(function (q) { return (x + q[0] * k) + "," + (y + q[1] * k); }).join(" L") + ' z" class="fy"/>' + GAP;
  }
  function coil(x, y, turns, side) { var d = "M" + x + "," + y; for (var i = 0; i < turns; i++) d += " a8,8 0 0 " + (side > 0 ? 1 : 0) + " 0,16"; return path(d, "fl", 2.2); }
  /* IEC switch, vertical, 40 high. kind "cb" = cross at the fixed contact, "ds" = bar */
  function sw(x, y, kind, closed) {
    var b = path("M" + x + "," + y + " V" + (y + 9) + " M" + x + "," + (y + 40) + " V" + (y + 32) + " L" + (closed ? x + "," + (y + 9) : (x - 16) + "," + (y + 10)), "fl", 2.4);
    return b + (kind === "cb" ? path("M" + (x - 5) + "," + (y + 4) + " l10,10 m0,-10 l-10,10", "fl", 2.2) : path("M" + (x - 8) + "," + (y + 9) + " h16", "fl", 2.4));
  }
  /* the same, horizontal, 40 wide */
  function swh(x, y, kind, closed) {
    var b = path("M" + x + "," + y + " H" + (x + 9) + " M" + (x + 40) + "," + y + " H" + (x + 32) + " L" + (closed ? (x + 9) + "," + y : (x + 10) + "," + (y - 16)), "fl", 2.4);
    return b + (kind === "cb" ? path("M" + (x + 4) + "," + (y - 5) + " l10,10 m0,-10 l-10,10", "fl", 2.2) : path("M" + (x + 9) + "," + (y - 8) + " v16", "fl", 2.4));
  }
  function trafo(x, y, r) { return circ(x, y, r, "fb", 2.2) + circ(x, y + r * 1.25, r, "fb", 2.2) + ring(x, y, r); }
  function head(s) { return T(W / 2, 18, s, { size: 15, weight: 700 }); }

  /* ---------- chapter 10 ---------- */
  F.c10_open = function () {
    var b = T(180, 15, "אותו זרם בכבל, שני מצבים של המעגל המשני", { size: 15, weight: 700 });
    function panel(y, open) {
      var cx = 82, mx = 262, s = R(4, y, 352, 256, "fb2");
      s += T(180, y + 19, open ? "מעגל משני פתוח" : "מעגל משני סגור", { size: 17, weight: 800 });
      s += hot("M18," + (y + 60) + " H332") + tri(336, y + 60, "r") + T(240, y + 43, "הזרם בכבל", { size: 14 });
      s += '<circle cx="' + cx + '" cy="' + (y + 60) + '" r="21" class="fl" style="fill:none;stroke-width:2.6"/>';
      s += thin("M" + (cx - 9) + "," + (y + 79) + " V" + (y + 172) + " H" + mx + " V" + (y + 156));
      if (!open) s += thin("M" + (cx + 9) + "," + (y + 79) + " V" + (y + 100) + " H" + mx + " V" + (y + 116)) + A(150, y + 100, 190, y + 100) + T(170, y + 119, "זרם משני", { size: 14 });
      else {
        s += thin("M" + (cx + 9) + "," + (y + 79) + " V" + (y + 104) + " H138") + thin("M190," + (y + 104) + " H" + mx + " V" + (y + 116));
        s += circ(138, y + 104, 4, "fb", 2) + circ(190, y + 104, 4, "fb", 2) + bolt(164, y + 104, 1.05) + T(160, y + 144, "כמה קילו־וולטים", { size: 16, weight: 800 });
      }
      s += meter(mx, y + 136, "A") + T(mx + 26, y + 136, open ? n("0") : "צג", { size: open ? 17 : 15, weight: open ? 800 : 400, anchor: "start" });
      s += T(180, y + 190, "השטף בליבה (להמחשה)", { size: 14 }) + R(24, y + 202, 312, 20, "fb", 2) + R(open ? 24 : 305, y + 202, open ? 312 : 31, 20, "fy", 2) + GAP;
      s += T(180, y + 239, open ? "אין מה שיאזן את השטף, והמתח בין הקצוות עולה" : "הזרם המשני מאזן כמעט את כל השטף", { size: 14, weight: 600 });
      return s;
    }
    b += panel(30, false) + panel(294, true);
    return fit(554, b, "השוואה בין שני מצבים של משנה זרם. בשניהם אותו זרם ממשיך לעבור בכבל המתח הגבוה. למעלה מעגל משני סגור דרך צג: הזרם המשני מאזן כמעט את כל השטף בליבה. למטה מעגל משני פתוח: הצג מראה אפס, השטף בליבה גדל, ובין קצות המעגל הפתוח נוצר מתח של כמה קילו־וולטים וקשת.");
  };

  F.c10_ctvt = function () {
    var b = head("איך מחברים כל אחד מהם") + hot("M20,66 H620") + T(320, 48, "מופע אחד של " + n("22 kV"), { size: 14 });
    // CT, right
    b += '<circle cx="450" cy="66" r="21" class="fl" style="fill:none;stroke-width:2.6"/>' + thin("M441,85 V200 H560 V165 M459,85 V108 H560 V125") + meter(560, 145, "A") + node(441, 200) + thin("M441,200 V210") + earth(441, 210);
    b += T(490, 145, n("75/1"), { size: 16, weight: 700 });
    // VT, left
    b += node(110, 66) + thin("M110,66 V104") + coil(110, 104, 4, 1) + thin("M110,168 V210") + earth(110, 210);
    b += L(127, 100, 127, 172) + L(133, 100, 133, 172) + coil(150, 104, 4, -1);
    b += thin("M150,104 V96 H262 V125 M150,168 V200 H262 V165") + R(182, 88, 40, 16, "fb", 0) + thin("M182,96 H222") + meter(262, 145, "V") + node(190, 200) + thin("M190,200 V210") + earth(190, 210);
    b += T(202, 118, "נתיך", { size: 14 }) + T(200, 145, "יחס 200", { size: 15, weight: 700 });
    b += L(320, 90, 320, 340, "fl fdash");
    [[480, "משנה זרם", "בטור עם הכבל", "מסוכן: מעגל פתוח", "נתיך במשני: אסור"], [160, "משנה מתח", "במקביל, אל המופע", "מסוכן: קצר", "נתיך במשני: מקובל,\nלפי התכנון"]].forEach(function (q, i) {
      b += T(q[0], 244, q[1], { size: 18, weight: 800 }) + T(q[0], 268, q[2], { size: 15 }) + T(q[0], 291, q[3], { size: 15, weight: 700 }) + T(q[0], i ? 323 : 314, q[4], { size: 15 });
    });
    return svg(344, b, "חיבור משנה זרם ומשנה מתח למופע של 22 קילו־וולט. משנה הזרם, יחס 75 ל־1, יושב בטור עם הכבל ומזין מד זרם בלי נתיך: אצלו מעגל משני פתוח מסוכן. משנה המתח, יחס 200, מחובר במקביל אל המופע ומזין מד מתח דרך נתיך: אצלו קצר במשני מסוכן. בשני המעגלים המשניים נקודה אחת מוארקת.");
  };

  /* ---------- chapter 11 ---------- */
  F.c11_path = function () {
    var b = head("זרם התקלה חוזר אל נקודת האפס של המקור");
    b += R(5, 290, 630, 66, "fb2", 0) + T(590, 340, "קרקע", { size: 15, weight: 700 });
    b += R(12, 40, 128, 212, "fb") + T(76, 58, "הרשת, מחוץ למפעל", { size: 13, weight: 700 });
    b += R(262, 40, 86, 134, "fb") + T(305, 58, n("J01"), { size: 16, weight: 800 }) + R(432, 40, 198, 134, "fb") + T(531, 58, n("J03"), { size: 16, weight: 800 });
    // source winding, neutral, source earth
    b += hot("M60,166 V198 V300") + coil(60, 102, 4, 1) + hot("M60,102 V88 H285 M325,88 H448 M488,88 H584") + swh(285, 88, "cb", true) + swh(448, 88, "cb", true);
    b += node(60, 180) + T(68, 193, "נקודת\nהאפס", { size: 14, anchor: "start", weight: 700 });
    // fault in the J03 termination, field earthing conductor, main bar
    b += hot("M584,88 V214") + bolt(584, 122, 1.15) + T(520, 122, "הבידוד נפרץ\nבסופית הכבל", { size: 14, weight: 700 });
    b += T(490, 158, "המפסק נפתח", { size: 14 });
    b += path("M270,214 H610", "fl", 9) + T(440, 238, "פס ההארקה הראשי", { size: 15, weight: 700 }) + hot("M584,214 H275");
    // sheath
    b += hot("M275,214 V130 H126 V236 H60") + T(204, 147, "דרך הסיכוך", { size: 14, weight: 700 });
    // ground
    b += hot("M330,214 V300") + path("M330,304 V324 H60 V304", "fl fhot fdash", 5) + T(195, 343, "דרך הקרקע", { size: 14, weight: 700 }) + T(342, 276, "אלקטרודה", { size: 14, anchor: "start" });
    b += tri(200, 88, "r") + tri(400, 88, "r") + tri(584, 192, "d") + tri(480, 214, "l") + tri(240, 130, "l") + tri(330, 260, "d") + tri(150, 324, "l") + tri(60, 272, "u");
    b += badge(614, 122, "1") + badge(557, 194, "2") + badge(300, 192, "3") + badge(33, 180, "4") + badge(549, 157, "5");
    return svg(360, b, "הדרך של זרם התקלה לאדמה. 1: בסופית הכבל של J03 המוליך נוגע במתכת מוארקת. 2: הזרם עובר במוליך ההארקה של השדה אל פס ההארקה הראשי. 3: הזרם מתחלק, חלק חוזר בסיכוך של הכבל הנכנס ל־J01 וחלק נכנס לקרקע דרך האלקטרודות. 4: שני החלקים חוזרים אל נקודת האפס של הרשת, מחוץ למפעל. 5: ההגנה ב־J03 מזהה זרם לאדמה והמפסק נפתח.");
  };

  F.c11_shift = function () {
    var b = head("מופע 1 נוגע באדמה, ברשת עם אפס מבודד"), r = 84, h = r * Math.sqrt(3) / 2;
    function panel(cx, cy, fault) {
      var p1 = [cx, cy - r], p2 = [cx + h, cy + r / 2], p3 = [cx - h, cy + r / 2], s = "";
      s += dash("M" + p1 + " L" + p2 + " L" + p3 + " z");
      if (!fault) [p1, p2, p3].forEach(function (p) { s += hot("M" + cx + "," + cy + " L" + p); });
      else [p2, p3].forEach(function (p) { s += hot("M" + p1 + " L" + p); });
      [[p1, "1", 0, -20], [p2, "2", 19, 6], [p3, "3", -19, 6]].forEach(function (q) { s += circ(q[0][0], q[0][1], 6, "fb", 2.4) + T(q[0][0] + q[2], q[0][1] + q[3], q[1], { size: 18, weight: 800 }); });
      s += T(cx, cy + r / 2 + 18, n("22 kV"), { size: 15 });
      if (!fault) s += node(cx, cy) + thin("M" + cx + "," + cy + " V" + (cy + 14)) + earth(cx, cy + 14);
      else s += thin("M" + (cx - 6) + "," + (cy - r) + " H" + (cx - 50) + " V" + (cy - r + 10)) + earth(cx - 50, cy - r + 10) + T(cx + 58, cy - 26, n("22 kV"), { size: 15, weight: 700, anchor: "start" }) + T(cx - 58, cy - 26, n("22 kV"), { size: 15, weight: 700, anchor: "end" });
      return s;
    }
    b += R(330, 34, 305, 270, "fb2") + R(5, 34, 305, 270, "fb2") + T(482, 54, "יום רגיל", { size: 17, weight: 800 }) + T(157, 54, "מופע 1 נוגע באדמה", { size: 17, weight: 800 });
    b += panel(482, 184, false) + panel(157, 184, true);
    b += T(482, 278, "כל מופע לאדמה: " + n("12.7 kV"), { size: 15 }) + T(157, 278, "מופעים " + n("2") + " ו־" + n("3") + " לאדמה: כ־" + n("22 kV"), { size: 15 });
    b += T(W / 2, 320, "קו עבה: מתח בין מופע לאדמה · קו מקווקו: בין המופעים, בלי שינוי", { size: 14 });
    return svg(334, b, "שני משולשי מתחים. ביום רגיל נקודת האדמה במרכז, וכל מופע נמצא 12.7 קילו־וולט ממנה. כשמופע 1 נוגע באדמה, נקודת האדמה עוברת אליו, ומופעים 2 ו־3 נמצאים כ־22 קילו־וולט ממנה. המתח בין המופעים נשאר 22 קילו־וולט בשני המצבים.");
  };

  /* ---------- chapter 12 ---------- */
  function si(I, Is, tms) { return tms * 0.14 / (Math.pow(I / Is, 0.02) - 1); }     // IEC standard inverse
  function t03(I) { return I >= 900 ? 0.05 : si(I, 60, 0.1); }                       // J03: 51 at 60 A, TMS 0.1; 50 at 900 A
  function t01(I) { return I >= 2000 ? Math.min(0.3, si(I, 130, 0.2)) : si(I, 130, 0.2); }   // J01: 51 at 130 A, TMS 0.2; 50 at 2000 A after 0.3 s

  F.c12_inverse = function () {
    var pts = []; for (var I = 80; I <= 700; I += 4) pts.push([I, si(I, 60, 0.1)]);
    function m(I, dx, dy) { var t = si(I, 60, 0.1), x = 70 + I / 700 * 550, y = 290 - t / 2.5 * 270; return circ(x, y, 5, "fdot") + T(x + dx, y + dy, n(I + " A") + "\n" + n(t.toFixed(2) + " s"), { size: 15, weight: 700 }); }
    var b = chart({ h: 330, xmin: 0, xmax: 700, ymin: 0, ymax: 2.5, xt: [], yt: [[0.5, n("0.5")], [1, n("1")], [1.5, n("1.5")], [2, n("2")]],
      bands: [[0, 60, "fband1", ""]], series: [{ pts: pts, cls: "fs1" }] });
    b += m(120, 44, -24) + m(180, 44, -20) + m(300, 16, -30) + m(640, 0, -50);
    b += T(W / 2 + 25, 318, "זרם בכבל, באמפר", { size: 14 }) + T(70 + 60 / 700 * 550, 305, n("60"), { size: 14, weight: 700 }) + T(70, 305, n("0"), { size: 14 }) + T(620, 305, n("700"), { size: 14 });
    b += '<text x="20" y="155" transform="rotate(-90 20 155)" font-size="14" text-anchor="middle" class="ft">זמן פעולה, בשניות</text>';
    b += path("M" + (70 + 60 / 700 * 550) + ",290 V20", "fl fdash") + T(400, 54, "משמאל לסף " + n("60 A") + " הממסר לא סופר", { size: 15 }) + T(400, 96, "זרם גדול יותר, זמן קצר יותר", { size: 16, weight: 700 });
    return svg(330, b, "עקומת הזמן ההפוכה של הגנה 51 בשדה J03, סף 60 אמפר ומכפיל זמן 0.1. בזרם 120 אמפר הזמן 1.00 שנייה, ב־180 אמפר 0.63, ב־300 אמפר 0.43 וב־640 אמפר 0.29 שנייה. העקומה יורדת מהר בהתחלה ומשתטחת בזרמים גבוהים.");
  };

  F.c12_curves = function () {
    var x0 = 42, x1 = 350, y0 = 408, y1 = 54, lx0 = Math.log(80), lx1 = Math.log(11000), ly0 = Math.log(0.035), ly1 = Math.log(4);
    function X(v) { return +(x0 + (Math.log(v) - lx0) / (lx1 - lx0) * (x1 - x0)).toFixed(1); }
    function Y(v) { return +(y0 - (Math.log(v) - ly0) / (ly1 - ly0) * (y0 - y1)).toFixed(1); }
    function curve(f, from, step, end) {
      var p = [], I; for (I = from; I < step; I *= 1.03) p.push(X(I) + "," + Y(f(I)));
      p.push(X(step) + "," + Y(f(step - 0.01)), X(step) + "," + Y(f(step)));
      for (I = step * 1.05; I < end; I *= 1.05) p.push(X(I) + "," + Y(f(I))); p.push(X(end) + "," + Y(f(end)));
      return "M" + p.join(" L");
    }
    var b = T(180, 15, "זמן הפעולה של " + n("J03") + " ושל " + n("J01") + " מול הזרם", { size: 15, weight: 700 }) + T(6, 40, "זמן פעולה, בשניות", { size: 13, anchor: "start" });
    b += L(x0, y0, x1, y0, "fax") + L(x0, y0, x0, y1, "fax");
    [[0.05, "0.05"], [0.1, "0.1"], [0.3, "0.3"], [1, "1"], [3, "3"]].forEach(function (t) { b += L(x0, Y(t[0]), x1, Y(t[0]), "fgrid") + T(x0 - 6, Y(t[0]), n(t[1]), { size: 14, anchor: "end" }); });
    [100, 375, 640, 1500, 9200].forEach(function (v) { b += L(X(v), y0, X(v), y0 + 5, "fax") + T(X(v), y0 + 17, n(String(v)), { size: 14 }); });
    b += path(curve(t03, 82, 900, 10500), "fs1", 3.6) + path(curve(t01, 200, 2000, 10500), "fs2", 3.6).replace("/>", ' stroke-dasharray="10 5"/>');
    [640, 9200].forEach(function (I) {
      var a = Y(t03(I)), c = Y(t01(I)), l = I === 640;
      b += '<line x1="' + X(I) + '" y1="' + (a - 8) + '" x2="' + X(I) + '" y2="' + (c + 8) + '" class="fl" marker-start="url(#ah)" marker-end="url(#ah)"/>';
      b += T(X(I) + (l ? 8 : -9), (a + c) / 2 + (l ? 13 : 0), "מרווח\n" + n((t01(I) - t03(I)).toFixed(2) + " s"), { size: 15, weight: 800, anchor: l ? "start" : "end" });
    });
    [375, 640, 1500, 9200].forEach(function (I) { b += circ(X(I), Y(t03(I)), 5, "fdot") + circ(X(I), Y(t01(I)), 5, "fdot"); });
    b += T(X(640) - 2, Y(t03(640)) + 19, n("0.29 s"), { size: 14, anchor: "end" }) + T(X(640) + 4, Y(t01(640)) - 16, n("0.86 s"), { size: 14, anchor: "start" });
    b += T(X(9200) - 9, Y(0.05) - 15, n("0.05 s"), { size: 14, anchor: "end" }) + T(x1, Y(0.3) - 16, n("0.30 s"), { size: 14, anchor: "end" });
    b += T(X(125), Y(0.4), n("J03"), { size: 18, weight: 800 }) + T(X(430), Y(2.2), n("J01"), { size: 18, weight: 800 });
    b += T(X(900) - 8, Y(0.077), n("50") + " של " + n("J03") + "\nמ־" + n("900 A"), { size: 14, anchor: "end" }) + T(X(2000) + 8, Y(0.62), n("50") + " של " + n("J01") + "\nמ־" + n("2000 A"), { size: 14, anchor: "start" });
    b += T(180, y0 + 39, "קצר אחרי " + n("J03") + ", באמפר (סולם לוגריתמי)", { size: 14 });
    return fit(460, b, "עקומות הזמן של J03, קו רציף, ושל J01, קו מקווקו, מול זרם הקצר. J01 תמיד איטי יותר. ב־375 אמפר 0.38 מול 1.31 שנייה. ב־640 אמפר 0.29 מול 0.86, מרווח 0.58 שנייה. מ־900 אמפר פועלת הגנה 50 של J03 בכ־0.05 שנייה, וב־1500 אמפר J01 ב־0.56. מ־2000 אמפר פועלת הגנה 50 של J01 אחרי 0.30 שנייה, וב־9200 אמפר המרווח יורד ל־0.25 שנייה.");
  };

  /* ---------- chapter 13 ---------- */
  F.c13_diff = function () {
    var b = "", rows = [["עומס מלא", "42 A", "2309 A", "2309 / 55 = 42", "0 A", 0], ["קצר בלוח " + n("A"), "650 A", "35,750 A", "35,750 / 55 = 650", "0 A", 1], ["קצר בתוך " + n("T1"), "640 A", "0 A", "0 / 55 = 0", "640 A", 2]];
    b += T(500, 16, "נכנס", { size: 15, weight: 700 }) + T(355, 16, "האזור המוגן", { size: 15, weight: 700 }) + T(212, 16, "יוצא", { size: 15, weight: 700 }) + T(62, 16, "ההפרש", { size: 15, weight: 700 });
    rows.forEach(function (q, i) {
      var y0 = 32 + i * 112, y = y0 + 44, f = q[5];
      b += R(5, y0, 630, 102, "fb2") + T(592, y, q[0].replace(" בלוח", "\nבלוח").replace(" בתוך", "\nבתוך").replace(" מלא", "\nמלא"), { size: 16, weight: 700 });
      b += '<rect x="272" y="' + (y0 + 8) + '" width="166" height="72" rx="4" class="fl fdash" style="fill:none"/>';
      b += hot("M548," + y + " H" + (f === 2 ? 358 : 160));
      if (f === 2) b += dash("M330," + y + " H160");
      b += circ(368, y, 20, "fb", 2.2) + circ(343, y, 20, "fb", 2.2) + '<circle cx="368" cy="' + y + '" r="20" class="fl" style="fill:none"/>';
      [438, 272].forEach(function (x) { b += '<circle cx="' + x + '" cy="' + y + '" r="11" class="fl" style="fill:none;stroke-width:2.6"/>'; });
      b += tri(405, y, "l", 8) + (f === 2 ? "" : tri(306, y, "l", 8));
      b += T(500, y - 20, n(q[1]), { size: 16, weight: 700 }) + T(212, y - 20, n(q[2]), { size: 16, weight: 700 }) + T(212, y + 42, n(q[3]), { size: 14 });
      if (f === 1) b += bolt(166, y, 1); if (f === 2) b += bolt(356, y, 1.2);
      b += T(500, y + 42, n("22 kV"), { size: 14 }) + T(355, y0 + 91, n("T1"), { size: 15, weight: 700 });
      b += box(16, y - 24, 92, 48, n(q[4]), f === 2 ? "fy" : "fb", { size: 19, weight: 800 });
    });
    b += T(W / 2, 382, "עיגול קטן על הקו: משנה זרם · ברק: מקום הקצר", { size: 14 });
    return svg(394, b, "הגנה דיפרנציאלית על T1 בשלושה מצבים, יחס 55. עומס מלא: נכנסים 42 אמפר, יוצאים 2309 שהם 42 אחרי חלוקה ב־55, ההפרש אפס. קצר בלוח A, מחוץ לאזור המוגן: נכנסים 650, יוצאים 35,750 שהם 650, ההפרש אפס. קצר בתוך T1: נכנסים 640, יוצאים אפס, ההפרש 640 אמפר וההגנה פועלת.");
  };

  F.c13_trip = function () {
    var b = head("מעגל ההפסקה: הממסר סוגר מגע, והסליל משחרר את הקפיץ");
    b += thin("M70,64 H420 M70,284 H420") + T(250, 48, n("+110 V DC"), { size: 15, weight: 700 }) + T(330, 298, n("−"), { size: 20, weight: 700 });
    // battery
    b += thin("M70,64 V150 M70,196 V284") + path("M52,150 H88 M52,174 H88", "fl", 2) + path("M61,162 H79 M61,186 H79", "fl", 5) + thin("M70,186 V196") + T(98, 166, "מצברים", { size: 15, weight: 700, anchor: "start" });
    // charger
    b += thin("M210,64 V146 M210,202 V284") + node(210, 64) + node(210, 284) + box(168, 146, 84, 56, "מטען", "fb", { size: 15 }) + A(302, 186, 253, 186) + T(280, 203, "מהרשת", { size: 14 });
    // trip branch
    b += thin("M420,64 V96 M420,136 V188 M420,228 V284");
    b += path("M420,96 V105 M420,136 V128 L404,104", "fl", 2.4) + R(396, 188, 48, 40, "fy", 0) + GAP;
    b += T(388, 116, "מגע הממסר", { size: 15, weight: 700, anchor: "end" }) + T(388, 208, "סליל\nהפסקה", { size: 15, weight: 700, anchor: "end" });
    b += badge(286, 116, "1") + T(384, 140, "נסגר בתקלה", { size: 14, anchor: "end" }) + badge(322, 208, "2");
    // breaker
    b += hot("M572,46 V120") + sw(572, 120, "cb", true) + hot("M572,160 V262") + T(572, 30, n("22 kV"), { size: 15, weight: 700 });
    b += L(444, 208, 508, 208, "fl fdash") + path("M508,208 V142 H568", "fl fdash", 1.8) + path("M470,142 l5,-9 8,18 8,-18 8,18 5,-9", "fl", 2);
    b += badge(508, 184, "3") + T(490, 116, "קפיץ דרוך", { size: 14, weight: 700 }) + T(590, 142, n("Q0"), { size: 16, weight: 800, anchor: "start" }) + T(560, 280, "המפסק נפתח", { size: 15, weight: 700 });
    b += T(W / 2, 326, "קצר קרוב מפיל את מתח הרשת. המצברים ממשיכים לתת מתח לסליל.", { size: 15 });
    return svg(340, b, "מעגל ההפסקה של מפסק. מצברים ומטען שמוזן מהרשת מחזיקים מתח פיקוד 110 וולט ישר. 1: בתקלה נסגר מגע הממסר. 2: זרם עובר בסליל ההפסקה. 3: הסליל משחרר קפיץ דרוך, והמפסק Q0 בקו 22 קילו־וולט נפתח. בקצר קרוב מתח הרשת קורס, והמצברים ממשיכים להזין את הסליל.");
  };

  /* ---------- chapter 14 ---------- */
  F.c14_rules = function () {
    var s = ["ניתוק מכל\nהמקורות", "נעילה\nושילוט", "בדיקת\nהיעדר מתח", "קיצור\nוהארקה", "תיחום\nחלקים חיים"], b = head("חמישה שלבים, מימין לשמאל"), w = 114, g = 14;
    s.forEach(function (q, i) {
      var x = W - 7 - w - i * (w + g), c = x + w / 2;
      b += R(x, 48, w, 190, "fb") + badge(c, 48, String(i + 1)) + T(c, 212, q, { size: 15, weight: 700 });
      if (i < 4) b += A(x - 1, 120, x - g + 1, 120);
      if (i === 0) b += hot("M" + c + ",74 V104") + sw(c, 104, "ds", false) + dash("M" + c + ",144 V182");
      if (i === 1) b += path("M" + (c - 14) + ",122 V106 a14,14 0 0 1 28,0 V122", "fl", 4) + R(c - 24, 122, 48, 38, "fy", 4) + circ(c, 138, 5, "ftk") + R(c - 1.5, 138, 3, 13, "ftk", 0);
      if (i === 2) b += dash("M" + (c - 28) + ",74 V120 M" + c + ",74 V120 M" + (c + 28) + ",74 V120") + circ(c, 130, 8, "fb", 2) + path("M" + c + ",138 V180", "fl", 5) + path("M" + (c - 10) + ",162 H" + (c + 10), "fl", 3);
      if (i === 3) b += thin("M" + (c - 28) + ",74 V130 M" + c + ",74 V160 M" + (c + 28) + ",74 V130 M" + (c - 28) + ",130 H" + (c + 28)) + node(c - 28, 130) + node(c, 130) + node(c + 28, 130) + earth(c, 160);
      if (i === 4) b += hot("M" + (c - 34) + ",74 V178") + path("M" + (c - 6) + ",84 V178 M" + (c + 38) + ",84 V178", "fl", 3) + R(c - 12, 104, 56, 14, "fy", 0) + R(c - 12, 138, 56, 14, "fy", 0) + GAP;
    });
    b += T(W / 2, 262, "כל שלב נשען על הקודם, והסדר הגיוני רק כשהוא שלם.", { size: 15 });
    return svg(276, b, "חמשת השלבים לפי הסדר: 1 ניתוק מכל המקורות, במרווח פתוח. 2 נעילה ושילוט. 3 בדיקת היעדר מתח בשלושת המופעים. 4 קיצור שלושת המופעים והארקה. 5 תיחום החלקים שנשארו חיים.");
  };

  F.c14_prove = function () {
    var b = T(180, 15, "הבוחן נבדק לפני, ונבדק שוב אחרי", { size: 15, weight: 700 }), h = 106, g = 20;
    function rod(x, y, on) {                 // detector on an insulated rod, held below the hand guard
      var s = path("M" + x + "," + (y + 10) + " V" + (y + 70), "fl", 6) + path("M" + (x - 13) + "," + (y + 48) + " H" + (x + 13), "fl", 4) + circ(x, y, 11, on ? "fy" : "fb", 2.4);
      if (on) s += path("M" + (x - 17) + "," + (y - 4) + " l-12,-3 M" + (x + 17) + "," + (y - 4) + " l12,-3 M" + (x - 19) + "," + (y + 7) + " h-13 M" + (x + 19) + "," + (y + 7) + " h13", "fl", 3);
      return s;
    }
    ["מקור ידוע", "צד " + n("22 kV") + " של " + n("T1"), "מקור ידוע, שוב"].forEach(function (q, i) {
      var y = 30 + i * (h + g), c = 92;
      b += R(4, y, 352, h, "fb2").replace("/>", i === 2 ? ' style="stroke:var(--text);stroke-width:3"/>' : "/>") + badge(335, y + 22, String(i + 1)) + T(314, y + 23, q, { size: 16, weight: 700, anchor: "end" });
      if (i !== 1) b += hot("M" + (c - 52) + "," + (y + 13) + " H" + (c + 52)) + rod(c, y + 28, true) + T(314, y + 54, "מגיב", { size: 19, weight: 800, anchor: "end" }) + T(314, y + 81, i ? "הבוחן עדיין תקין" : "הבוחן תקין", { size: 15, anchor: "end" });
      else {
        [[58, "1"], [0, "2"], [-58, "3"]].forEach(function (p) { b += path("M" + (c + p[0] - 22) + "," + (y + 13) + " H" + (c + p[0] + 22), "fl fdash", 3) + rod(c + p[0], y + 28, false) + T(c + p[0] - 19, y + 57, p[1], { size: 16, weight: 800 }); });
        b += T(314, y + 54, "שותק, שותק, שותק", { size: 16, weight: 800, anchor: "end" }) + T(314, y + 81, "שלושת המופעים", { size: 15, anchor: "end" });
      }
      if (i < 2) b += A(180, y + h + 1, 180, y + h + g - 1);
    });
    b += box(4, 400, 352, 38, "הגיב שוב: יש הוכחת היעדר מתח", "fy", { size: 16, weight: 800 }) + box(4, 446, 352, 50, "לא הגיב: שלוש השתיקות\nלא שוות דבר, ומתחילים מחדש", "fb", { size: 15 });
    b += T(180, 524, "לפני כן: " + n("Q1") + " ו־" + n("Q2") + " מנותקים ונעולים.\nאחרי כן: רישום נקודה, שעה ותוצאה.", { size: 14 });
    return fit(546, b, "הוכחת היעדר מתח בצד 22 קילו־וולט של T1. 1: הבוחן, על מוט מבודד, מגיב על מקור ידוע. 2: הבוחן שותק בכל אחד משלושת המופעים. 3: הבוחן מגיב שוב על המקור הידוע. אם הגיב שוב, יש הוכחת היעדר מתח. אם לא הגיב, שלוש השתיקות לא שוות דבר ומתחילים מחדש בבוחן תקין.");
  };

  /* ---------- chapter 15 ---------- */
  F.c15_permit = function () {
    var b = head("בכל רגע אדם אחד בלבד מחזיק באחריות"), w = 130, X = [500, 344, 166, 10];
    b += R(5, 34, 630, 92, "fb2") + R(5, 134, 630, 92, "fb2") + T(320, 80, "סמיר", { size: 18, weight: 800 }) + T(320, 214, "אחראי העבודה של הקבלן", { size: 15, weight: 800 });
    [["פתיחה", "מנותק, נעול,\nהוכח, מוארק ותחום", 0], ["קבלה", "ראיתי, והבנתי\nמה נשאר חי", 1], ["החזרה", "האנשים יצאו,\nאפשר לחבר מתח", 1], ["ביטול", "בדקתי במקום.\nלא עובדים יותר\nלפי ההיתר", 0]].forEach(function (q, i) {
      var y = q[2] ? 142 : 42, ww = i === 1 || i === 2 ? w : w, h = q[2] ? 60 : 76;
      b += R(X[i], y, ww, h, "fb") + T(X[i] + ww / 2, y + 14, q[0], { size: 16, weight: 800 }) + T(X[i] + ww / 2, y + (q[2] ? 40 : 49), q[1], { size: 14, lh: 17 });
    });
    b += P("M565,118 V172 H476", "fl").replace("/>", ' marker-end="url(#ah)"/>') + A(344, 172, 298, 172) + P("M166,172 H75 V120", "fl").replace("/>", ' marker-end="url(#ah)"/>') + T(321, 158, "עבודה", { size: 14, weight: 700 });
    b += T(W / 2, 246, "מי מחזיק באחריות", { size: 15, weight: 700 });
    b += box(476, 260, 159, 36, "סמיר", "fb", { size: 15 }) + box(166, 260, 306, 36, "אחראי העבודה", "fy", { size: 15 }) + box(5, 260, 157, 36, "סמיר", "fb", { size: 15 });
    b += T(W / 2, 314, "מי שקיבל הוא מי שמחזיר. מי שפתח הוא מי שמבטל.", { size: 15 });
    return svg(328, b, "חיי היתר עבודה על T1, מימין לשמאל. פתיחה: סמיר חותם שהמקום מנותק, נעול, הוכח, מוארק ותחום. קבלה: אחראי העבודה של הקבלן חותם שראה והבין מה נשאר חי. אחרי העבודה, החזרה: אותו אחראי חותם שהאנשים יצאו ואפשר לחבר מתח. ביטול: סמיר בדק במקום ומבטל. האחריות עוברת מסמיר לאחראי העבודה וחוזרת לסמיר.");
  };

  F.c15_transfer = function () {
    var b = head("העברת לוח " + n("A") + " מ־" + n("T2") + " חזרה ל־" + n("T1")), w = 203, g = 10;
    [["Q2 מוכנס, פתוח", "חי, מ־T2", false, true], ["Q-AB נפתח", "כבוי, בתיאום", false, false], ["Q2 נסגר", "חי, מ־T1", true, false]].forEach(function (q, i) {
      var x = W - 5 - w - i * (w + g), a = x + 46, c = x + 158, live = q[2] || q[3], s = R(x, 46, w, 244, "fb2") + badge(x + w / 2, 46, String(i + 1));
      s += T(x + w / 2, 74, i ? (i === 1 ? n("Q-AB") + " נפתח" : n("Q2") + " נסגר") : n("Q2") + " מוכנס, פתוח", { size: 16, weight: 800 });
      s += trafo(a, 104, 12) + trafo(c, 104, 12) + T(a + 18, 112, n("T1"), { size: 15, weight: 700, anchor: "start" }) + T(c - 18, 112, n("T2"), { size: 15, weight: 700, anchor: "end" });
      s += hot("M" + a + ",131 V146") + sw(a, 146, "cb", q[2]) + (q[2] ? hot("M" + a + ",186 V206") : live ? hot("M" + a + ",186 V206") : dash("M" + a + ",186 V206")) + T(a + 14, 168, n("Q2"), { size: 15, weight: 700, anchor: "start" });
      s += hot("M" + c + ",131 V146") + sw(c, 146, "cb", true) + hot("M" + c + ",186 V206");
      s += (live ? path("M" + (x + 12) + ",206 H" + (x + 81), "fl fhot", 8) : path("M" + (x + 12) + ",206 H" + (x + 81), "fl fdash", 3)) + path("M" + (x + 121) + ",206 H" + (x + 193), "fl fhot", 8) + swh(x + 81, 206, "cb", q[3]) + T(x + 101, 227, n("Q-AB"), { size: 14, weight: 700 });
      s += T(x + 30, 226, n("A"), { size: 17, weight: 800 }) + T(x + 176, 226, n("B"), { size: 17, weight: 800 });
      s += box(x + 14, 246, w - 28, 34, "לוח " + n("A") + ": " + (i === 0 ? "חי, מ־" + n("T2") : i === 1 ? "כבוי, בתיאום" : "חי, מ־" + n("T1")), i === 1 ? "fy" : "fb", { size: 15 });
      b += s;
    });
    [0, 1].forEach(function (i) { var x = W - 5 - w - i * (w + g); b += A(x + 5, 168, x - g - 3, 168); });
    b += T(W / 2, 308, "קו עבה: חי · קו דק מקווקו: בלי מתח · " + n("T1") + " ו־" + n("T2") + " לא מתחברים במקביל", { size: 14 });
    return svg(322, b, "שלושה שלבים בהעברת העומס של לוח A. 1: Q2 מוכנס למקומו ונשאר פתוח, המקשר Q-AB סגור, ולוח A חי מ־T2. 2: Q-AB נפתח, ולוח A כבוי להפסקה קצרה ומתואמת. 3: Q2 נסגר, ולוח A חי מ־T1. בשום שלב T1 ו־T2 לא מחוברים במקביל.");
  };

  /* ---------- chapter 16 ---------- */
  F.c16_gas = function () {
    var b = chart({ h: 300, xmin: 0, xmax: 13, ymin: 0, ymax: 14, xt: [[0, "הדגימה הקודמת"], [12, "הדגימה החדשה"]].map(function (q) { return [q[0], ""]; }), yt: [[0, n("0")], [6, n("6")], [12, n("12")]],
      series: [{ pts: [[0, 0], [12, 12]], cls: "fs1" }, { pts: [[0, 0], [11.77, 0], [12, 12]], cls: "fs2 fdash" }] });
    b += T(300, 16, "אותם " + n("12 ppm") + ", שני סיפורים (להמחשה)", { size: 15, weight: 700 });
    b += circ(70, 260, 6, "fdot") + circ(70 + 12 / 13 * 550, 260 - 12 / 14 * 240, 6, "fdot");
    b += T(74, 278, "דגימה קודמת: " + n("0"), { size: 14, weight: 700, anchor: "start" }) + T(634, 278, "אחרי " + n("12") + " חודשים", { size: 14, weight: 700, anchor: "end" }) + T(570, 34, n("12 ppm"), { size: 16, weight: 800 });
    b += T(230, 118, "קצב קבוע:\n" + n("1 ppm") + " לחודש", { size: 16, weight: 700 }) + T(440, 218, "הכול בשבוע האחרון:\n" + n("12 ppm") + " בשבוע", { size: 16, weight: 700 });
    b += '<text x="22" y="140" transform="rotate(-90 22 140)" font-size="14" text-anchor="middle" class="ft">אצטילן (' + n("ppm") + ")</text>";
    b += T(W / 2, 314, "שתי הדגימות זהות בשני הסיפורים. רק דגימה חוזרת ומהירה מבדילה ביניהם.", { size: 15 });
    return svg(328, b, "שני מהלכים אפשריים בין אותן שתי דגימות, אפס ואחרי 12 חודשים 12 ppm אצטילן. קו רציף: עלייה קבועה של 1 ppm לחודש. קו מקווקו: אפס לאורך כל השנה, וקפיצה של 12 ppm בשבוע האחרון. הדגימות עצמן לא מבדילות בין השניים.");
  };

  F.c16_thermal = function () {
    /* fixed thermal palette: this is a picture of a camera image, so it does not follow the theme */
    var pal = [[30, "#1B1040"], [40, "#5B1A78"], [48, "#8E2A80"], [55, "#C8405F"], [62, "#F07A35"], [71, "#FFE36B"]];
    function col(t) { for (var i = 1; i < pal.length; i++) if (t <= pal[i][0]) return pal[i][1]; return pal[pal.length - 1][1]; }
    function r(x, y, w, h, f, rx) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" fill="' + f + '"/>'; }
    function e(x, y, a, c, f) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + c + '" fill="' + f + '"/>'; }
    var b = T(430, 16, "צילום תרמי (להמחשה)", { size: 15, weight: 700 }) + r(230, 30, 400, 236, pal[0][1], 4);
    [[565, 48, "1"], [430, 71, "2"], [295, 49, "3"]].forEach(function (p) {
      var x = p[0], y = 140, hotOne = p[1] > 60;
      b += r(x - 13, 62, 26, 170, col(40));
      if (hotOne) b += e(x, y, 56, 62, pal[1][1]) + e(x, y, 46, 50, pal[2][1]) + e(x, y, 37, 40, pal[3][1]) + e(x, y, 28, 30, pal[4][1]) + e(x, y, 18, 19, pal[5][1]);
      else b += e(x, y, 30, 32, pal[1][1]) + e(x, y, 21, 22, pal[2][1]);
      b += T(x, 46, "מופע " + p[2], { size: 15, weight: 700, cls: "ftw2" }) + T(x, 250, n(p[1] + "°C"), { size: 19, weight: 800, cls: "ftw2" });
    });
    b += '<defs><linearGradient id="c16tg" x1="0" y1="1" x2="0" y2="0">' + pal.map(function (q) { return '<stop offset="' + ((q[0] - 30) / 41).toFixed(2) + '" stop-color="' + q[1] + '"/>'; }).join("") + '</linearGradient></defs><rect x="204" y="48" width="14" height="200" fill="url(#c16tg)" stroke="currentColor"/>';
    b += T(211, 38, n("71°"), { size: 13 }) + T(211, 259, n("30°"), { size: 13 });
    b += T(98, 46, "משווים בין דומים", { size: 16, weight: 700 }) + T(98, 78, "החריג: " + n("71°C"), { size: 15 }) + T(98, 106, "החם שבשני הדומים:\n" + n("49°C"), { size: 15 });
    b += box(10, 140, 176, 62, n("71 − 49 = 22") + "\nמעלות הפרש", "fy", { size: 18, weight: 800 });
    b += T(98, 234, "עומס " + n("722 A") + "\nאוויר " + n("30°C"), { size: 15 });
    b += T(W / 2, 288, "הזרם במופעים דומה והחום לא. הממצא הוא ההפרש.", { size: 15 });
    return svg(302, b, "צילום תרמי מצויר של שלושת חיבורי Q3 בלוח C, בעומס 722 אמפר ובאוויר 30 מעלות. מופע 1 ב־48 מעלות, מופע 2 ב־71 מעלות עם כתם חום גדול סביב החיבור, מופע 3 ב־49 מעלות. ההפרש בין החריג לחם שבשני הדומים הוא 22 מעלות, וזה הממצא.");
  };

  /* ---------- chapter 17 ---------- */
  F.c17_live = function () {
    var b = head("המצב ב־" + n("13:42") + ": רק " + n("Q0") + " נפתח");
    b += path("M60,86 H620", "fl fhot", 8) + T(330, 66, "פס הצבירה " + n("22 kV") + ": חי", { size: 15, weight: 700 });
    // J01 infeed
    b += hot("M90,22 V40") + sw(90, 40, "cb", true) + hot("M90,80 V86") + T(108, 58, n("J01"), { size: 15, weight: 700, anchor: "start" });
    // J03
    b += hot("M210,86 V96") + sw(210, 96, "ds", true) + hot("M210,136 V146") + sw(210, 146, "cb", false) + dash("M210,186 V222") + trafo(210, 236, 14) + dash("M210,268 V276") + sw(210, 276, "cb", true) + dash("M210,316 V340");
    b += T(228, 116, n("Q1") + " סגור", { size: 15, weight: 700, anchor: "start" }) + T(228, 166, n("Q0") + " פתוח", { size: 15, weight: 800, anchor: "start" }) + T(232, 246, n("T1"), { size: 16, weight: 800, anchor: "start" }) + T(228, 296, n("Q2"), { size: 15, weight: 700, anchor: "start" }) + T(176, 110, n("J03"), { size: 16, weight: 800, anchor: "end" });
    b += path("M130,340 H290", "fl fdash", 4) + T(180, 362, "לוח " + n("A") + ": חשוך", { size: 15, weight: 700 });
    // tie
    b += swh(330, 340, "cb", false) + dash("M290,340 H330") + hot("M370,340 H410") + T(350, 362, n("Q-AB"), { size: 15, weight: 700 });
    // J04 / T2 / B
    b += hot("M460,86 V96") + sw(460, 96, "ds", true) + hot("M460,136 V146") + sw(460, 146, "cb", true) + hot("M460,186 V222") + trafo(460, 236, 14) + hot("M460,268 V276") + sw(460, 276, "cb", true) + hot("M460,316 V340") + path("M410,340 H510", "fl fhot", 8);
    b += T(482, 246, n("T2"), { size: 16, weight: 800, anchor: "start" }) + T(460, 362, "לוח " + n("B") + ": חי", { size: 15, weight: 700 }) + T(478, 116, n("J04"), { size: 16, weight: 800, anchor: "start" });
    // J05 / T3
    b += hot("M580,86 V96") + sw(580, 96, "ds", true) + circ(580, 110, 4.5, "fb", 2) + hot("M580,136 V222") + T(592, 116, n("J05"), { size: 16, weight: 800, anchor: "start" }) + trafo(580, 236, 14) + T(600, 246, n("T3"), { size: 16, weight: 800, anchor: "start" });
    b += R(572, 152, 16, 40, "fb", 0) + thin("M580,152 V192") + T(560, 172, "נתיך", { size: 14, anchor: "end" });
    // hazards beside the dark part
    b += R(6, 156, 156, 100, "fb2") + T(84, 176, "הכבל ו־" + n("T1"), { size: 15, weight: 800 }) + T(84, 218, "מטען שנשאר, או\nהזנה מצד " + n("400 V") + ".\nבחזקת חי", { size: 15 });
    b += L(162, 206, 204, 206) ;
    b += T(W / 2, 390, "קו עבה: מוזן עכשיו · קו מקווקו: לא הוכח היעדר מתח, ולכן בחזקת חי", { size: 14 });
    return svg(402, b, "תרשים חד־קווי של המצב בשעה 13:42. רק המפסק Q0 בשדה J03 פתוח. פס הצבירה 22 קילו־וולט חי, מוזן מ־J01 וממשיך להזין את T2 ואת T3. Q1 עדיין סגור, ולכן J03 חי עד Q0. בכבל וב־T1 יכול להיות מטען או הזנה מצד 400 וולט. לוח A חשוך, אבל אפשר להזין אותו דרך Q-AB. שום חלק לא הוכח כחסר מתח.");
  };

  F.c17_timeline = function () {
    var b = T(180, 15, "מההפסקה ועד הדיווח הראשון", { size: 15, weight: 700 }), h = 60, g = 14, r = 294;
    [["הפסקה", "חבטה, לוח " + n("A") + " כבה", n("13:42")], ["אנשים קודם", "נפגע, אש, עשן? מי היה ליד? מי מנהל?", ""], ["הקפאת מצב", "לא סוגרים, לא פותחים, לא מאפסים", ""], ["דיווח לסמיר", "מה נראה ונשמע, בלי הסבר לסיבה", n("13:46")]].forEach(function (q, i) {
      var y = 32 + i * (h + g), m = y + h / 2, o = i === 1 ? "ftk" : "ft";
      b += R(4, y, 268, h, i === 1 ? "fy" : "fb") + T(138, y + 19, q[0], { size: 17, weight: 800, cls: o }) + T(138, y + 42, q[1], { size: 14.5, cls: o });
      b += L(272, m, r - 6, m) + (q[2] ? circ(r, m, 7, "fdot") + T(332, m, q[2], { size: 17, weight: 800 }) : circ(r, m, 5, "fb"));
      if (i < 3) b += A(r, m + 9, r, m + h + g - 9);
    });
    b += R(4, 332, 352, 74, "fb2") + T(180, 369, "עשן, אש, רעש שחוזר, שמן על הרצפה,\nהתראת גז נמוך או אדם חסר:\nסימן אחד מספיק. עוצרים את הבירור ויוצאים.", { size: 15, weight: 700 });
    return fit(412, b, "ציר הזמן של הדקות הראשונות ב־12.3, מלמעלה למטה. 13:42: הפסקה, חבטה ולוח A כבה. אחר כך אנשים קודם: האם יש נפגע, אש או עשן, מי היה ליד הציוד ומי מנהל את האירוע. אחר כך הקפאת מצב: לא סוגרים, לא פותחים ולא מאפסים. 13:46: דיווח לסמיר על מה שנראה ונשמע, בלי הסבר לסיבה. בכל שלב, סימן אחד של עשן, אש, רעש שחוזר, שמן על הרצפה, התראת גז נמוך או אדם חסר מספיק כדי לצאת.");
  };

  Object.assign(C.figPlace, {
    "10.3.1": "c10_open", "10.4.1": "c10_ctvt",
    "11.1.3": "c11_path", "11.3.3": "c11_shift",
    "12.2.1": "c12_inverse", "12.3.4": "c12_curves",
    "13.2.2": "c13_diff", "13.4.1": "c13_trip",
    "14.1.2": "c14_rules", "14.3.3": "c14_prove",
    "15.3.1": "c15_permit", "15.4.6": "c15_transfer",
    "16.3.3": "c16_gas", "16.4.1": "c16_thermal",
    "17.1.2": "c17_live", "17.1.4": "c17_timeline"
  });
})();

/* Photos, all free to use, resized and converted to WebP. "chNN" opens chapter NN; photoPlace puts the others inside lessons ("chapter.segment.screen"). */
COURSE.photos = {
 "ch01": {
  "src": "photos/ch01.webp",
  "w": 1280,
  "h": 737,
  "alt": "מבנה תחנת טרנספורמציה קומפקטית עם שלוש דלתות מאווררות",
  "shows": "תחנת טרנספורמציה טרומית במבנה בטון, עם שלוש דלתות מתכת ושלטי אזהרה עליהן.",
  "author": "Pavvel70",
  "licence": "CC0",
  "licenceUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
  "source": "https://commons.wikimedia.org/wiki/File:Kontenerowa_stacja_transformatorowa_w_obudowie_betonowej.jpg"
 },
 "ch01b": {
  "src": "photos/ch01b.webp",
  "w": 1400,
  "h": 1050,
  "alt": "מעבר בין שתי שורות של תאי מיתוג בחדר מתח גבוה",
  "shows": "חדר מיתוג 25 ק״ו בתחנת משנה: שתי שורות תאי מיתוג משני צדי מעבר ודלת יציאה בקצהו.",
  "author": "Arnaugir",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Subestaci%C3%B3_de_Mas_Xirgu_-_sala_SF6_25KV.jpg"
 },
 "ch02": {
  "src": "photos/ch02.webp",
  "w": 960,
  "h": 720,
  "alt": "קשת חשמלית זוהרת בין שתי אלקטרודות בתוך שמן",
  "shows": "פריצה חשמלית וקשת בין שתי אלקטרודות בזמן בדיקת שמן שנאים.",
  "author": "HVWeb",
  "licence": "Public domain",
  "licenceUrl": "https://creativecommons.org/publicdomain/mark/1.0/",
  "source": "https://commons.wikimedia.org/wiki/File:BA75-b2hv-Breakdown-during-transformer-oil-testing.jpg"
 },
 "ch02b": {
  "src": "photos/ch02b.webp",
  "w": 1400,
  "h": 933,
  "alt": "משולש צהוב עם סמל ברק על משטח כחול",
  "shows": "שלט אזהרה משולש מפני סכנת חשמל, על משטח מתכת כחול. השלט לא אומר מה המתח.",
  "author": "Serge Quadrado",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Electricity_Danger_Sign.jpg"
 },
 "ch03": {
  "src": "photos/ch03.webp",
  "tall": true,
  "w": 854,
  "h": 1120,
  "alt": "אדם בחליפת מגן מפני הבזק קשת, עם ברדס ומשקף כהה",
  "shows": "אדם לובש חליפת מגן מפני הבזק קשת, עם ברדס ומשקף כהה. על החליפה רשום דירוג של 100 קלוריות לסמ״ר.",
  "author": "PEO ACWA",
  "licence": "CC BY 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/2.0",
  "source": "https://commons.wikimedia.org/wiki/File:Pueblo_Chemical_Agent-Destruction_Pilot_Plant_Protection_Gear_(5571650875).jpg"
 },
 "ch04": {
  "src": "photos/ch04.webp",
  "w": 960,
  "h": 720,
  "alt": "חזית לוח מיתוג עם תרשים חד־קווי של ארבעה תאים",
  "shows": "תרשים חד־קווי מצויר על חזית מיתוג 20 ק״ו: פס צבירה, ארבעה תאים, ומצבי הארקה מסומנים באדום.",
  "author": "MdE",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Netzstation_Schaltanlage.jpg"
 },
 "ch05": {
  "src": "photos/ch05.webp",
  "w": 1400,
  "h": 933,
  "alt": "לוחית נתונים של שנאי מוצמדת לצלעות הקירור",
  "shows": "לוחית נתונים של שנאי תלת־פאזי: 75 קו״א, 6,000/400 וולט, קבוצת חיבור Yzn5, קירור ONAN, מתח קצר 3.9%.",
  "author": "Ordercrazy",
  "licence": "CC0",
  "licenceUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
  "source": "https://commons.wikimedia.org/wiki/File:Kurzwellensendeanlage_Wertachtal_(004).jpg"
 },
 "ch06": {
  "src": "photos/ch06.webp",
  "w": 1400,
  "h": 2100,
  "alt": "מפסק נשלף עם שש זרועות מגע אדומות על עגלה",
  "shows": "מפסק נשלף על עגלת שירות, עם שש זרועות מגע אדומות, לפני שורת תאי מיתוג.",
  "author": "Braveheart",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Umspannwerk_Wienerberg_12.JPG"
 },
 "ch06b": {
  "src": "photos/ch06b.webp",
  "w": 1400,
  "h": 1867,
  "alt": "תא ואקום גלילי עם גוף קרמי לבן",
  "shows": "תא ואקום של מפסק, עם גוף קרמי לבן, מפורק ומונח על משטח עבודה. המגעים נמצאים בפנים, ולא רואים אותם.",
  "author": "Cwalker99",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Vacuum_circuit_breaker.jpeg"
 },
 "ch07": {
  "src": "photos/ch07.webp",
  "w": 1400,
  "h": 933,
  "alt": "שורת תאי מיתוג אפורים ולידם מפסק על עגלה",
  "shows": "שורת תאי מיתוג של ABB בתחנת משנה, ומשמאל מפסק נשלף על עגלה.",
  "author": "Braveheart",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Umspannwerk_Wienerberg_09.JPG"
 },
 "ch07b": {
  "src": "photos/ch07b.webp",
  "w": 1400,
  "h": 932,
  "alt": "מבט מקרוב לאורך שורת תאי מיתוג עם ממסרי הגנה",
  "shows": "שורת תאי מיתוג 20 ק״ו מדגם K‑131, עם ממסרי הגנה בדלתות התאים.",
  "author": "Izma94",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:%D0%9A%D0%A0%D0%A3_%D0%9A-131_%D0%BD%D0%B0_20_%D0%BA%D0%92_%D0%BF%D1%80%D0%BE%D0%B8%D0%B7%D0%B2%D0%BE%D0%B4%D1%81%D1%82%D0%B2%D0%B0_%D0%90%D0%9E_%22%D0%9C%D0%BE%D1%81%D1%8D%D0%BB%D0%B5%D0%BA%D1%82%D1%80%D0%BE%22.jpg"
 },
 "ch08": {
  "src": "photos/ch08.webp",
  "w": 1400,
  "h": 1050,
  "alt": "שנאי אפור עם צלעות קירור בתוך מאצרה",
  "shows": "שנאי חלוקה בתוך מאצרה, וברקע תאי מיתוג מודולריים 20 ק״ו.",
  "author": "Cjp24",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:11-Transformateur_%C3%A9lectrique_et_cellules_de_20_kV.jpg"
 },
 "ch08b": {
  "src": "photos/ch08b.webp",
  "w": 1400,
  "h": 1050,
  "alt": "שנאי יבש עם סלילים יצוקים אדומים",
  "shows": "שנאי יצוק (יבש) 20 ק״ו / 400 וולט בהספק 400 קו״א.",
  "author": "Rotkaeppchen68",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Gie%C3%9Fharztransformator_400_kVA.jpg"
 },
 "ch09": {
  "src": "photos/ch09.webp",
  "w": 1400,
  "h": 1046,
  "alt": "שלוש סופיות כבל מתכתיות זו לצד זו בתא מיתוג",
  "shows": "שלוש סופיות כבל 20 ק״ו בתוך תא מיתוג סגור, אחת לכל פאזה.",
  "author": "Ravager911",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Endverschluss.jpg"
 },
 "ch09b": {
  "src": "photos/ch09b.webp",
  "w": 1400,
  "h": 1715,
  "alt": "חתך עגול של כבל עם שלושה מוליכי נחושת בבידוד לבן",
  "shows": "חתך של כבל תת־ימי תלת־גידי בבידוד XLPE: מוליכי נחושת, בידוד לבן, ושריון חוטי פלדה. זהו כבל 245 ק״ו, ולא כבל של צרכן 22 ק״ו.",
  "author": "Z22",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Wolfe_Island_Wind_Project_Submarine_Power_Cable.jpg"
 },
 "ch10": {
  "src": "photos/ch10.webp",
  "w": 1400,
  "h": 1050,
  "alt": "שלושה שנאי זרם מורכבים סביב כבלים שחורים",
  "shows": "שנאי זרם 33 ק״ו מהסוג שהכבל עובר דרכו, יחידה על כל אחד משלושת הכבלים.",
  "author": "Darklanlan",
  "licence": "CC BY 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:33kV_Cable-through_Current_Transformer.jpg"
 },
 "ch11": {
  "src": "photos/ch11.webp",
  "w": 1400,
  "h": 1050,
  "alt": "פסי נחושת עם מהדקים ומוליכים צהובים־ירוקים וכחולים",
  "shows": "פסי נחושת בלוח חשמל שאליהם מחוברים מוליכי הארקה בצבע צהוב־ירוק ומוליכים כחולים.",
  "author": "Asurnipal",
  "licence": "CC BY-SA 4.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/4.0",
  "source": "https://commons.wikimedia.org/wiki/File:Dornbirn-modern_main_earthing_busbar_(copper)-01ASD_-_Kopie.jpg"
 },
 "ch12": {
  "src": "photos/ch12.webp",
  "w": 960,
  "h": 1281,
  "alt": "ממסר הגנה עם צג, לחצנים ומפתחות בורר",
  "shows": "ממסר הגנה דיגיטלי Siemens SIPROTEC, שעל הצג שלו תרשים חד־קווי של השדה.",
  "author": "Zen 38",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Protective_relay.jpg"
 },
 "ch12b": {
  "src": "photos/ch12b.webp",
  "w": 1400,
  "h": 1050,
  "alt": "נתיך מתח גבוה פתוח עם מוט תומך לבן בתוכו",
  "shows": "חלקו התחתון של נתיך 20 ק״ו, 6 אמפר, פתוח כך שרואים את התומך הפנימי.",
  "author": "Christian Gies",
  "licence": "Public domain",
  "licenceUrl": "https://creativecommons.org/publicdomain/mark/1.0/",
  "source": "https://commons.wikimedia.org/wiki/File:20kV_Sicherung_offen.JPG"
 },
 "ch13": {
  "src": "photos/ch13.webp",
  "w": 1400,
  "h": 1050,
  "alt": "מבודדים חומים של מגיני מתח יתר ושנאי זרם בחצר תחנה",
  "shows": "מגיני מתח יתר (משמאל) ושנאי זרם בחצר תחנת משנה למתח גבוה.",
  "author": "PtiBzh",
  "licence": "CC0",
  "licenceUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
  "source": "https://commons.wikimedia.org/wiki/File:Pont-l%27Abb%C3%A9_high-voltage_substation_02_-_Surge_protection.jpg"
 },
 "ch13b": {
  "src": "photos/ch13b.webp",
  "w": 1400,
  "h": 1206,
  "alt": "שורות מצברים על מעמדים בחדר תחנה, שחור־לבן",
  "shows": "סוללת מצברים על מעמדים בבניין השירות של חצר המיתוג בסכר הובר; צילום תיעוד בשחור־לבן.",
  "author": "Dobson-Brown, Deborah",
  "licence": "Public domain",
  "licenceUrl": "https://creativecommons.org/publicdomain/mark/1.0/",
  "source": "https://commons.wikimedia.org/wiki/File:Arizona-Nevada_Switchyard_service_building_battery_rack,_view_southwest_-_Hoover_Dam,_Arizona-Nevada_Switchyard,_U.S._Highway_93,_Boulder_City,_Clark_County,_NV_HAER_NV-27-F-18.tif"
 },
 "ch14": {
  "src": "photos/ch14.webp",
  "w": 1400,
  "h": 933,
  "alt": "כבל הארקה עם מלחציים על תיק אדום פתוח",
  "shows": "ערכת הארקה ניידת לקו מגע של רכבת: כבל, מלחציים ותיק נשיאה, מוצגת בתרגיל כבאות. היא לא הסט התלת־מופעי שנדרש במסדר של `22 kV`.",
  "author": "BFV Radkersburg",
  "licence": "CC BY-SA 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/2.0",
  "source": "https://commons.wikimedia.org/wiki/File:%C3%96BB_Mureck_Konrad_(28)_(31017628817).jpg"
 },
 "ch14b": {
  "src": "photos/ch14b.webp",
  "w": 1400,
  "h": 1050,
  "alt": "מפסק ראשי עם מנעול תלוי ותגית אדומה",
  "shows": "מפסק ראשי של לוח מתח נמוך, נעול במנעול תלוי, עם תגית אדומה. המנעול מונע סגירה. הוא לא מראה מרווח ניתוק, ולכן לבדו הוא לא ניתוק.",
  "author": "Svetina D at Slovenian Wikipedia",
  "licence": "Public domain",
  "licenceUrl": "https://creativecommons.org/publicdomain/mark/1.0/",
  "source": "https://commons.wikimedia.org/wiki/File:Glavno_stikalo,_zavarovano_pred_ne%C5%BEelenim_vklopom.JPG"
 },
 "ch15": {
  "src": "photos/ch15.webp",
  "tall": true,
  "w": 1400,
  "h": 1863,
  "alt": "לוח הפעלה עם תרשים חד־קווי, מחוונים ולחצנים ירוקים ואדומים",
  "shows": "לוח הפעלה של מפסק 20 ק״ו: תרשים שדה עם מחווני מצב ולחצני חיבור וניתוק.",
  "author": "Geoprofi",
  "licence": "CC BY-SA 2.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/2.0",
  "source": "https://commons.wikimedia.org/wiki/File:LeistSch20.JPG"
 },
 "ch16": {
  "src": "photos/ch16.webp",
  "w": 1400,
  "h": 1408,
  "alt": "חמישה מכשירים לבדיקת התנגדות בידוד",
  "shows": "בודקי התנגדות בידוד של Megger בכמה גדלים, חלקם במזוודה.",
  "author": "Megger Ltd.",
  "licence": "CC BY 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:Insulation_testers_by_Megger.jpg"
 },
 "ch17": {
  "src": "photos/ch17.webp",
  "w": 960,
  "h": 720,
  "alt": "סימני חריכה מסועפים על בידוד אדום ליד מגע מתכתי",
  "shows": "נזק מפריקה שטחית על בידוד של עגלת מפסק: סימני פחם מסועפים על המשטח האדום.",
  "author": "Manning0225",
  "licence": "CC BY-SA 3.0",
  "licenceUrl": "https://creativecommons.org/licenses/by-sa/3.0",
  "source": "https://commons.wikimedia.org/wiki/File:CB_Truck_showing_surface_discharge_damage.jpg"
 },
 "ch18": {
  "src": "photos/ch18.webp",
  "w": 1400,
  "h": 1050,
  "alt": "צילום מלמעלה של תחנת משנה עם שנאי ומבנה מיתוג",
  "shows": "מבט מלמעלה על תחנת משנה לחלוקה: שנאי, מבנה מיתוג וציוד חצר מגודר.",
  "author": "Rsparks3",
  "licence": "CC0",
  "licenceUrl": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
  "source": "https://commons.wikimedia.org/wiki/File:Distribution_substation_switchgear.jpg"
 }
};
COURSE.photoPlace = {"1.1.2": "ch01b", "2.1.4": "ch02b", "6.2.3": "ch06b", "7.5.1": "ch07b", "8.2.2": "ch08b", "9.1.3": "ch09b", "12.4.1": "ch12b", "13.4.6": "ch13b", "14.2.3": "ch14b"};
