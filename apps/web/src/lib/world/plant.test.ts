import { describe, expect, it } from "vitest";
import { apply, describePlant, normalPlant, OUTAGE, RETURN, type Plant, type Step } from "./plant";

/** Every state the facility passes through. */
function states(from: Plant, steps: readonly Step[]): Plant[] {
  const out = [from];
  for (const s of steps) for (const change of s.then ? [s.start, s.then] : [s.start]) out.push(apply(out.at(-1)!, change));
  return out;
}

const outage = states(normalPlant(), OUTAGE);
const back = states(outage.at(-1)!, RETURN);

describe("the outage scenario", () => {
  it("never joins the generators to the grid", () => {
    for (const p of [...outage, ...back]) expect(p.qg && (p.q1 || p.q2), describePlant(p)).toBe(false);
  });

  it("keeps the servers fed, from the batteries whenever the board is dead", () => {
    for (const p of [...outage, ...back]) {
      const board = (p.q1 && p.mains) || (p.qg && p.g.includes(3));
      expect(p.ups === "bat" || (board && p.f.ups), describePlant(p)).toBe(true);
    }
  });

  it("ends where it began", () => {
    // charging takes hours, so the batteries are not full yet
    expect({ ...back.at(-1), batt: 100 }).toEqual(normalPlant());
  });

  it("shows the synchroscope working exactly while a generator is synchronised", () => {
    for (const s of [...OUTAGE, ...RETURN]) expect(Boolean(s.sync)).toBe(apply(normalPlant(), s.start).g.includes(2));
  });

  it("does not change the state it is given", () => {
    const p = normalPlant();
    apply(p, OUTAGE[1]!.start);
    expect(p).toEqual(normalPlant());
  });
});
