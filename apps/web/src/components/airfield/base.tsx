import type { ReactNode } from "react";

/** Shared pieces of the airfield drawings. All drawings are 360 wide, so their text stays readable on a phone. */

export const W = 360;
export const line = "stroke-slate-700 dark:stroke-slate-300";
export const red = "stroke-rose-700 dark:stroke-rose-400";
export const blue = "stroke-brand-700 dark:stroke-brand-300";
export const green = "stroke-emerald-700 dark:stroke-emerald-400";
export const redInk = "fill-rose-800 dark:fill-rose-300";
export const blueInk = "fill-brand-800 dark:fill-brand-200";
export const greenInk = "fill-emerald-800 dark:fill-emerald-300";
export const soft = "fill-slate-600 dark:fill-slate-400";
export const grid = "stroke-slate-200 dark:stroke-slate-700";
export const panel = "fill-slate-100 dark:fill-slate-800";
export const pavement = "fill-slate-300 dark:fill-slate-700";

/** Colours of the lights themselves: the same in both themes, with an outline so white shows on white. */
export const LIGHT = { white: "#ffffff", yellow: "#facc15", red: "#dc2626", green: "#16a34a", blue: "#2563eb", off: "#64748b" } as const;
export type LightColor = keyof typeof LIGHT;

export const Lamp = ({ x, y, color = "white", r = 4 }: { x: number; y: number; color?: LightColor; r?: number }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={LIGHT[color]} className="stroke-slate-700 dark:stroke-slate-200" strokeWidth="1" />
    {color === "off" && <path d={`M${x - r * 0.6} ${y - r * 0.6} l${r * 1.2} ${r * 1.2} M${x + r * 0.6} ${y - r * 0.6} l${-r * 1.2} ${r * 1.2}`} className="stroke-white" strokeWidth="1.2" />}
  </g>
);

export const Box = ({ x, y, w, h, children }: { x: number; y: number; w: number; h: number; children?: ReactNode }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx="6" className={`${panel} ${line}`} strokeWidth="1.5" />
    {children}
  </g>
);

export const Path = ({ d, className = line, width = 2, dash }: { d: string; className?: string; width?: number; dash?: string }) => <path d={d} className={`fill-none ${className}`} strokeWidth={width} strokeDasharray={dash} strokeLinejoin="round" />;

/** A line with a small arrow head at (x, y), pointing in `to`. */
export const Head = ({ x, y, to, className = soft }: { x: number; y: number; to: "left" | "right" | "up" | "down"; className?: string }) => {
  const d = { left: "l8 -4 v8 z", right: "l-8 -4 v8 z", up: "l-4 8 h8 z", down: "l-4 -8 h8 z" }[to];
  return <path d={`M${x} ${y} ${d}`} className={className} />;
};

export const Earth = ({ x, y, className = green }: { x: number; y: number; className?: string }) => <Path d={`M${x} ${y} v10 M${x - 9} ${y + 10} h18 M${x - 6} ${y + 14} h12 M${x - 3} ${y + 18} h6`} className={className} />;

/** A numbered mark, for a list below the drawing. */
export const Pin = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g>
    <circle cx={x} cy={y} r="9" className="fill-amber-300 stroke-amber-800" strokeWidth="1" />
    <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="700" className="fill-slate-900">
      {n}
    </text>
  </g>
);
