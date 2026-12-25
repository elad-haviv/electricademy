import { resistivityAt } from "./cable";
import { assertPositive } from "./validate";

/** Generator, uninterruptible supply and DC auxiliary supply. */

export function generatorCheck(i: { kva: number; powerFactor: number; loadKw: number; loadKva: number; startKva: number; transientReactance: number }) {
  assertPositive(i.kva, "kva");
  assertPositive(i.startKva, "startKva");
  const rated = (i.kva * 1000) / (Math.sqrt(3) * 400);
  return {
    kwShare: i.loadKw / (i.kva * i.powerFactor),
    kvaShare: i.loadKva / i.kva,
    /** Dip of the terminal voltage when the motor starts. */
    dip: i.transientReactance / (i.transientReactance + i.kva / i.startKva),
    rated,
    /** Three-phase current held for some seconds with boosted excitation. */
    sustained: 3 * rated,
  };
}

/** Battery (Ah) for `kw` of load during `minutes`, with the inverter's efficiency, the high-rate factor and ageing. */
export function upsBattery(i: { kw: number; minutes: number; efficiency: number; batteryVoltage: number; rateFactor: number; ageing: number }) {
  for (const [k, v] of Object.entries(i)) assertPositive(v, k);
  const energy = ((i.kw / i.efficiency) * i.minutes) / 60;
  const needed = energy / i.rateFactor / i.ageing;
  return { energyKwh: energy, naiveAh: (energy * 1000) / i.batteryVoltage, neededKwh: needed, neededAh: (needed * 1000) / i.batteryVoltage };
}

/** Voltage lost on a two-wire DC line (V), copper at `temperatureC`. */
export function dcDrop(current: number, lengthM: number, section: number, temperatureC = 70): number {
  assertPositive(current, "current");
  assertPositive(lengthM, "lengthM");
  assertPositive(section, "section");
  return (2 * current * lengthM * resistivityAt("copper", temperatureC)) / section;
}
