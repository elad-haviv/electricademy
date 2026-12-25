/* course engine · figure toolkit: helpers for inline SVG diagrams. The figures themselves live in content/figures.js.
   Colours come from CSS classes (see ".fig" in css/app.css), so every figure follows the theme and dark mode. */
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

  C.fig = { W: W, T: T, R: R, box: box, A: A, L: L, P: P, svg: svg, chart: chart };
  C.figures = {};   /* id -> function returning an <svg> string */
  C.figPlace = {};  /* "chapter.segment.screen" -> figure id; shown after the first block of that screen */
  /* Self-hosted photos (content/figures.js, C.photos): file, size, alt, what it shows, author, licence and source. */
  C.credit = function (p) {
    return '<span class="credit">צילום: <a href="' + esc(p.source) + '" target="_blank" rel="noopener">' + esc(p.author) + "</a>, " + (p.licenceUrl ? '<a href="' + esc(p.licenceUrl) + '" target="_blank" rel="noopener">' + esc(p.licence) + "</a>" : esc(p.licence)) + "</span>";
  };
  C.photoHTML = function (p, hero) {
    var img = '<img src="' + p.src + "?v=" + C.version + '" width="' + p.w + '" height="' + p.h + '" alt="' + esc(p.alt) + '" decoding="async"' + (hero ? "" : ' loading="lazy"') + ">";
    return '<figure class="photo' + (hero ? " opener" + (p.tall ? " tall" : "") : "") + '">' + img + "<figcaption>" + esc(p.shows) + " " + C.credit(p) + "</figcaption></figure>";
  };
  C.photoList = function () { return Object.keys(C.photos || {}).map(function (k) { return C.photos[k]; }); };
  C.figureHTML = function (id) {
    var f = C.figures[id]; if (!f) return "";
    try { return '<figure class="fig">' + f() + "</figure>"; } catch (e) { console.error(e); return ""; }
  };
})();
