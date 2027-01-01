/** Lightning drawn on a 2D canvas, always along a line. Used by LiveRail. */

type Point = readonly [number, number];

const ease = (x: number) => x * x * (3 - 2 * x);

/** Smooth noise between -0.5 and 0.5. */
function noise(x: number, seed: number) {
  const i = Math.floor(x);
  const f = x - i;
  const at = (n: number) => {
    const q = Math.sin(n * 12.9898) * 43758.5453;
    return q - Math.floor(q);
  };
  return at(i + seed) * (1 - f) + at(i + 1 + seed) * f - 0.5;
}

/** A straight live conductor from `a` to `b`: a core, three filaments around it, and yellow pulses that travel along it. */
export function bolt(c: CanvasRenderingContext2D, a: Point, b: Point, color: string, time: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!length) return;
  const ux = (b[0] - a[0]) / length;
  const uy = (b[1] - a[1]) / length;
  const beat = time * 5;
  const i = Math.floor(beat);
  const f = ease(beat - i);
  c.save();
  c.lineJoin = "round";
  c.strokeStyle = color;
  const line = (alpha: number, width: number) => {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.stroke();
  };
  for (let s = 0; s < 4; s++) {
    const wave = (d: number, k: number, seed: number) => noise(d * k, seed + i * 7) * (1 - f) + noise(d * k, seed + i * 7 + 7) * f;
    c.beginPath();
    for (let d = 0; d <= length; d += s ? 6 : Math.max(30, length)) {
      const q = s ? wave(d, 0.045, s * 31) * 13 + wave(d, 0.13, s * 57) * 7 : 0;
      c[d ? "lineTo" : "moveTo"](a[0] + ux * d - uy * q, a[1] + uy * d + ux * q);
    }
    if (s) line(0.75, 1.3);
    else {
      line(0.1, 16);
      line(0.18, 7);
      line(1, 2.2);
    }
  }
  c.globalAlpha = 0.9;
  for (let d = (time * 130) % 340; d < length; d += 340) {
    const x = a[0] + ux * d;
    const y = a[1] + uy * d;
    const g = c.createRadialGradient(x, y, 0, x, y, 14);
    g.addColorStop(0, "rgba(250,204,21,.95)");
    g.addColorStop(1, "rgba(250,204,21,0)");
    c.fillStyle = g;
    c.fillRect(x - 14, y - 14, 28, 28);
  }
  c.restore();
}
