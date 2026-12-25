import { describe, expect, it } from "vitest";
import { breakerAmps, INITIAL, operate, toggleFault, totalFlow } from "./flowEngineDemo";

describe("the Flow Engine demo", () => {
  it("shows the currents and powers that Flow Engine gives for the same network", () => {
    expect(breakerAmps(INITIAL, "q1")).toBeCloseTo(36.1, 1);
    expect(breakerAmps(INITIAL, "q2")).toBeCloseTo(86.6, 1);
    expect(breakerAmps(INITIAL, "q3")).toBeCloseTo(57.7, 1);
    expect(breakerAmps(INITIAL, "q0")).toBeCloseTo(179.2, 0);
    const t = totalFlow(INITIAL);
    expect(t.p).toBeCloseTo(106.8, 1);
    expect(t.q).toBeCloseTo(63.4, 1);
    expect(t.pf).toBeCloseTo(0.86, 2);
  });

  it("trips only the breaker of the faulted feeder", () => {
    const net = toggleFault(INITIAL, "l2");
    expect(net.breakers).toEqual({ q0: "closed", q1: "closed", q2: "trip", q3: "closed" });
    expect(breakerAmps(net, "q2")).toBe(0);
  });

  it("resets a tripped breaker to open, and trips again until the fault is repaired", () => {
    let net = operate(toggleFault(INITIAL, "l2"), "q2");
    expect(net.breakers.q2).toBe("open");
    net = operate(net, "q2");
    expect(net.breakers.q2).toBe("trip");
    net = operate(operate(toggleFault(net, "l2"), "q2"), "q2");
    expect(net.breakers.q2).toBe("closed");
  });

  it("trips a faulted feeder when the main breaker brings the supply back", () => {
    const dead = toggleFault(operate(INITIAL, "q0"), "l1");
    expect(dead.breakers.q1).toBe("closed");
    expect(operate(dead, "q0").breakers.q1).toBe("trip");
  });
});
