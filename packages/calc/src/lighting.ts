import { assertFraction, assertPositive } from "./validate";

/** Lighting by the lumen method, and the point method for emergency luminaires. */

/** Room index k = a·b / (h·(a+b)); h is the height of the luminaires above the working plane. */
export function roomIndex(length: number, width: number, height: number): number {
  assertPositive(length, "length");
  assertPositive(width, "width");
  assertPositive(height, "height");
  return (length * width) / (height * (length + width));
}

export interface LumenInput {
  /** Maintained illuminance required on the plane (lx). */
  illuminance: number;
  /** Lit area (m²). */
  area: number;
  /** Luminous flux of one luminaire (lm). */
  flux: number;
  /** Utilisation factor, from the maker's table for the room index and the reflectances. */
  utilisation: number;
  /** Maintenance factor. */
  maintenance: number;
}

/** Luminaires needed, before rounding up to a layout: N = E·A / (Φ·UF·MF). */
export function luminairesNeeded({ illuminance, area, flux, utilisation, maintenance }: LumenInput): number {
  assertPositive(illuminance, "illuminance");
  assertPositive(area, "area");
  assertPositive(flux, "flux");
  assertFraction(utilisation, "utilisation");
  assertFraction(maintenance, "maintenance");
  return (illuminance * area) / (flux * utilisation * maintenance);
}

/** Maintained illuminance that `count` luminaires give (lx). */
export function maintainedIlluminance({ count, area, flux, utilisation, maintenance }: Omit<LumenInput, "illuminance"> & { count: number }): number {
  assertPositive(count, "count");
  assertPositive(area, "area");
  assertPositive(flux, "flux");
  assertFraction(utilisation, "utilisation");
  assertFraction(maintenance, "maintenance");
  return (count * flux * utilisation * maintenance) / area;
}

/** Horizontal illuminance (lx) on the floor from a luminaire of `intensity` cd hung at `height`, at a horizontal `distance`: E = I·cos³θ / h². */
export function pointIlluminance(intensity: number, height: number, distance: number): number {
  assertPositive(intensity, "intensity");
  assertPositive(height, "height");
  return (intensity * height) / (height * height + distance * distance) ** 1.5;
}

/** Largest spacing (m) at which two equal luminaires together still give `minimum` lx midway between them. */
export function emergencySpacing(intensity: number, height: number, minimum: number): number {
  assertPositive(minimum, "minimum");
  // Each gives half the minimum at half the spacing.
  const cos = ((minimum / 2) * height * height / intensity) ** (1 / 3);
  if (cos >= 1) return 0;
  return 2 * height * Math.tan(Math.acos(cos));
}
