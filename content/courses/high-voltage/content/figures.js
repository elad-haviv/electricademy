/* This course's diagrams, their placement, and the chapter photos. See references/visuals.md in the skill and assets/example/figures.js for 29 real ones.
   Every figure is a function that returns an <svg> string built with the toolkit in js/figures.js. Text comes from the lesson; numbers must match the screen it sits on. */
(function () {
  "use strict";
  var C = window.COURSE, G = C.fig, F = C.figures;
  var W = G.W, T = G.T, R = G.R, box = G.box, A = G.A, L = G.L, P = G.P, svg = G.svg, chart = G.chart;

  /* A right-to-left flow of steps: the most common figure. Delete or adapt.
  F.flow = function () {
    var s = ["שלב 1", "שלב 2", "שלב 3", "שלב 4"], b = "", w = 120, g = 24;
    s.forEach(function (q, i) { var x = W - 20 - w - i * (w + g); b += box(x, 40, w, 56, q, i === 2 ? "fy" : "fb"); if (i < s.length - 1) b += A(x - 1, 68, x - g + 1, 68); });
    b += T(W / 2, 18, "כותרת קצרה", { size: 13, weight: 700 }) + T(W / 2, 120, "שורת הסבר אחת", { size: 12, cls: "ftm" });
    return svg(135, b, "תיאור מלא של השרטוט לקוראי מסך");
  };
  */

  /* "chapter.segment.screen" -> figure id */
  C.figPlace = {};

  /* chapter -> [Unsplash photo id (the part after "photo-" in the image URL), photographer name, photographer username]. Remove the line to have no photos.
  C.photos = { "1": ["1581094480465-4e6c25fb4a52", "ThisisEngineering", "thisisengineering"] };
  */
})();
