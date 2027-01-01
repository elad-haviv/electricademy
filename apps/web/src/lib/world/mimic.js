/* eslint-disable @typescript-eslint/no-unused-expressions */
/**
 * The one-line diagram of the facility. One drawing serves the page's SCADA panel and the control room's wall in 3D.
 * A closed breaker is a filled square, an open one a hollow square. The colour shows the source, never the voltage:
 * blue for the grid, yellow for the generators, green for the batteries.
 */
export const SRC = {
  grid: "#60b4fa",
  gen: "#facc15",
  bat: "#34d399",
  off: "#64748b",
};
export function draw(c, w, h, S, time = 0) {
  const nr = w / h < 1.7,
    WW = nr ? 600 : 1000,
    X = (x) => (nr ? x * 0.56 + 30 : x),
    k = Math.min(w / WW, h / 400),
    ox = (w - WW * k) / 2,
    oy = (h - 400 * k) / 2;
  c.save();
  c.fillStyle = "#0b1430";
  c.fillRect(0, 0, w, h);
  c.translate(ox, oy);
  c.scale(k, k);
  c.lineCap = "round";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const T = (s, x, y, z = 17, col = "#e2e8f0", a = "center", wt = 600) => {
    // a narrow drawing is small, so its small words grow more
    c.font = `${wt} ${z * (!nr ? 1 : z < 19 ? 1.3 : 1.14)}px "Heebo Variable",Heebo,Arial,sans-serif`;
    c.direction = /[א-ת]/.test(s) ? "rtl" : "ltr";
    c.textAlign = a;
    c.fillStyle = col;
    c.fillText(s, x, y);
  };
  const L = (p, src, f = 1) => {
    c.strokeStyle = SRC[src];
    c.lineWidth = src == "off" ? 2.5 : 4;
    c.setLineDash([]);
    c.beginPath();
    p.forEach((q, i) => c[i ? "lineTo" : "moveTo"](X(q[0]), q[1]));
    c.stroke();
    if (src != "off" && f) {
      c.strokeStyle = "#fff";
      c.globalAlpha = 0.75;
      c.lineWidth = 2;
      c.setLineDash([5, 19]);
      c.lineDashOffset = -time * 34;
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
    }
  };
  const B = (x, y, on, src, n, side = 1) => {
    x = X(x);
    c.fillStyle = "#0b1430";
    c.fillRect(x - 11, y - 13, 22, 26);
    const col = on ? SRC[src] : "#94a3b8";
    c.strokeStyle = col;
    c.lineWidth = 3;
    if (on) {
      c.fillStyle = col;
      c.fillRect(x - 9, y - 9, 18, 18);
    }
    c.strokeRect(x - 9, y - 9, 18, 18);
    T(
      n,
      x + side * 17,
      y,
      16,
      on ? "#fff" : "#94a3b8",
      side > 0 ? "left" : "right",
      800,
    );
  };
  // what is live is coloured; the dashes move only where energy flows
  const useA = (S.f.ups && S.ups == "line") || S.f.chill,
    useB = S.f.pump || S.f.light,
    flow = {
      q1: S.mains && S.q1 && (useA || (S.qc && !S.q2 && useB)),
      q2: S.mains && S.q2 && (useB || (S.qc && !S.q1 && useA)),
      qg: S.qg && (useA || (S.qc && useB)),
    };
  const g = S.mains ? "grid" : "off",
    bA =
      S.q1 && S.mains
        ? "grid"
        : S.qg
          ? "gen"
          : S.qc && S.q2 && S.mains
            ? "grid"
            : "off",
    bB = S.q2 && S.mains ? "grid" : S.qc ? bA : "off",
    gb = S.g.some((x) => x == 3) ? "gen" : "off";
  T("22 kV", X(500), 16, 17, S.mains ? "#fff" : "#94a3b8");
  L(
    [
      [500, 30],
      [500, 58],
    ],
    g,
    flow.q1 || flow.q2,
  );
  for (const [x, n, q] of [
    [170, "T1", "q1"],
    [830, "T2", "q2"],
  ]) {
    L(
      [
        [500, 58],
        [x, 58],
        [x, 92],
      ],
      g,
      flow[q],
    );
    c.strokeStyle = SRC[g];
    c.lineWidth = 3.5;
    for (const y of [106, 126]) {
      c.beginPath();
      c.arc(X(x), y, 14, 0, 7);
      c.stroke();
    }
    T(n, X(x) - 22, 116, 17, "#fff", "right", 800);
    L(
      [
        [x, 140],
        [x, 172],
      ],
      g,
      flow[q],
    );
    const s = S[q] && S.mains ? "grid" : "off";
    L(
      [
        [x, 186],
        [x, 230],
      ],
      s,
      flow[q],
    );
    B(x, 180, S[q], s == "off" ? "off" : s, q.toUpperCase());
  }
  const gap = nr ? 86 : 64;
  for (const i of [0, 2])
    L(
      [
        [400 + (i - 1) * gap, 128],
        [400, 128],
      ],
      gb,
      flow.qg && S.g[i] == 3,
    );
  [0, 1, 2].forEach((i) => {
    const x = 400 + (i - 1) * gap,
      s = S.g[i],
      r = s >= 1,
      starting = s == 0.5;
    c.fillStyle = r ? "#facc15" : "#0b1430";
    // blinks while it starts
    c.strokeStyle =
      r || (starting && Math.sin(time * 7) > -0.4) ? "#facc15" : "#64748b";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(X(x), 82, 16, 0, 7);
    c.fill();
    c.stroke();
    T(
      "G" + (i + 1),
      X(x),
      83,
      nr ? 15 : 16,
      r ? "#111827" : "#cbd5e1",
      "center",
      800,
    );
    L(
      [
        [x, 98],
        [x, 105],
      ],
      r ? "gen" : "off",
      0,
    );
    L(
      [
        [x, 119],
        [x, 128],
      ],
      s == 3 ? "gen" : "off",
      0,
    );
    c.fillStyle = s == 3 ? SRC.gen : "#0b1430";
    c.strokeStyle = s == 3 ? SRC.gen : "#94a3b8";
    c.lineWidth = 2.5;
    c.fillRect(X(x) - 6, 106, 12, 12);
    c.strokeRect(X(x) - 6, 106, 12, 12);
  });
  L(
    [
      [400, 128],
      [400, 172],
    ],
    gb,
    flow.qg,
  );
  L(
    [
      [400, 186],
      [400, 230],
    ],
    S.qg ? gb : "off",
    flow.qg,
  );
  B(400, 180, S.qg, "gen", "QG");
  const bus = (a, b, s) => {
    c.strokeStyle = SRC[s];
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(X(a), 230);
    c.lineTo(X(b), 230);
    c.stroke();
  };
  bus(70, 470, bA);
  bus(530, 930, bB);
  L(
    [
      [470, 230],
      [530, 230],
    ],
    S.qc ? bA : "off",
    0,
  );
  B(500, 230, S.qc, S.qc ? bA : "off", "");
  T("QC", X(500), 256, 16, S.qc ? "#fff" : "#94a3b8", "center", 800);
  T(
    bA == "off" ? "0 V" : "400 V",
    X(70),
    211,
    15,
    bA == "off" ? "#94a3b8" : SRC[bA],
    "left",
    700,
  );
  T(
    bB == "off" ? "0 V" : "400 V",
    X(930),
    211,
    15,
    bB == "off" ? "#94a3b8" : SRC[bB],
    "right",
    700,
  );
  const F = (x, n, src, on, ls) => {
    const s = on ? src : "off";
    L(
      [
        [x, 234],
        [x, 262],
      ],
      src,
      on && x != 130 ? 1 : on && S.ups == "line",
    );
    L(
      [
        [x, 276],
        [x, 314],
      ],
      s,
      x != 130 || S.ups == "line",
    );
    B(x, 269, on, s, "");
    T(n, X(x), 374, 21, (ls || s) == "off" ? "#94a3b8" : "#fff", "center", 700);
    return s;
  };
  const uo = S.ups == "bat" ? "bat" : S.f.ups ? bA : "off",
    ui = F(130, "שרתים ובקרה", bA, S.f.ups, uo),
    U = X(130);
  L(
    [
      [130, 314],
      [130, 352],
    ],
    uo,
  );
  c.fillStyle = "#16234a";
  c.strokeStyle = SRC[uo];
  c.lineWidth = 3;
  c.fillRect(U - 32, 304, 64, 28);
  c.strokeRect(U - 32, 304, 64, 28);
  T("UPS", U, 319, 15, "#fff", "center", 800);
  {
    const s = S.ups == "bat" ? "bat" : S.batt < 100 ? ui : "off";
    c.strokeStyle = SRC[s];
    c.lineWidth = s == "off" ? 2.5 : 4;
    c.beginPath();
    c.moveTo(U - 32, 318);
    c.lineTo(U - 50, 318);
    c.stroke();
  }
  const bx = U - 94;
  T(Math.round(S.batt) + "%", bx + 22, 347, 16, "#a7f3d0", "center", 700);
  c.strokeStyle = "#34d399";
  c.lineWidth = 2.5;
  c.strokeRect(bx, 304, 44, 28);
  c.fillStyle = "#34d399";
  c.fillRect(bx + 3, 307, (38 * S.batt) / 100, 22);
  const ld = (x, s, d) => {
      c.save();
      c.translate(X(x), 334);
      c.strokeStyle = c.fillStyle = SRC[s];
      c.lineWidth = 3;
      d();
      c.restore();
    },
    spin = (s) => (s == "off" ? 0 : time * 3);
  const m = F(330, "מיזוג", bA, S.f.chill);
  ld(330, m, () => {
    c.beginPath();
    c.arc(0, 0, 20, 0, 7);
    c.stroke();
    c.rotate(spin(m));
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2);
      c.beginPath();
      c.ellipse(9, 0, 8, 3.4, 0, 0, 7);
      c.fill();
    }
  });
  const p = F(640, "מכון שאיבה", bB, S.f.pump);
  ld(640, p, () => {
    c.beginPath();
    c.arc(0, 0, 20, 0, 7);
    c.stroke();
    c.rotate(spin(p));
    c.beginPath();
    c.moveTo(-11, -11);
    c.lineTo(15, 0);
    c.lineTo(-11, 11);
    c.closePath();
    c.fill();
  });
  const a = F(830, "תאורה", bB, S.f.light);
  ld(830, a, () => {
    c.beginPath();
    c.arc(0, -3, 13, 0, 7);
    a == "off" ? c.stroke() : c.fill();
    c.fillRect(-6, 12, 12, 7);
  });
  c.restore();
}
export const normal = () => ({
  mains: true,
  q1: true,
  q2: true,
  qc: false,
  qg: false,
  g: [0, 0, 0],
  ups: "line",
  batt: 100,
  f: { ups: true, chill: true, pump: true, light: true },
});
