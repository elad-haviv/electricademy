import { beforeEach, describe, expect, it, vi } from "vitest";
import { emptyProjectFile, type ProjectFileState } from "./projectFile";
import type { SaveResult } from "./projectFileActions";

/** A server that saves like the real one, and can lose its answer on the way back. */
let server: ProjectFileState;
let loseAnswer = false;
const save = (baseRevision: number, change: (s: ProjectFileState) => void): SaveResult => {
  if (baseRevision !== server.revision) return { ok: false, error: "conflict", message: "", state: structuredClone(server) };
  change(server);
  server.revision++;
  if (loseAnswer) throw new Error("connection lost");
  return { ok: true, state: structuredClone(server) };
};
vi.mock("./projectFileActions", () => ({
  saveSheet: async (i: { baseRevision: number; id: string; sheet: ProjectFileState["data"]["sheets"][string] }) =>
    // The database returns keys in its own order.
    save(i.baseRevision, (s) => void (s.data.sheets[i.id] = { rows: i.sheet.rows.map((r) => ({ values: Object.fromEntries(Object.entries(r.values).reverse()), id: r.id })) })),
  saveLoadTable: async ({ baseRevision, ...table }: { baseRevision: number }) => save(baseRevision, (s) => void Object.assign(s.data, table)),
  saveCircuitCard: async () => save(0, () => {}),
}));
const { ProjectStore } = await import("./projectStore");
const sheet = (p: string) => ({ rows: [{ id: "1", values: { p, pf: "0.8" } }] });

describe("saving the project file", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    loseAnswer = false;
    server = { data: emptyProjectFile(), revision: 1 };
  });
  it("goes on after an answer that was lost, without calling it a change made elsewhere", async () => {
    const store = new ProjectStore("u", structuredClone(server));
    loseAnswer = true;
    store.setSheet("transformer", sheet("500"));
    await store.flush();
    expect(store.getSnapshot().status).toBe("error");
    loseAnswer = false;
    store.setSheet("transformer", sheet("510"));
    await store.flush();
    expect(store.getSnapshot().status).toBe("saved");
    expect(server.data.sheets.transformer!.rows[0]!.values.p).toBe("510");
  });
  it("does the same for the load table", async () => {
    const store = new ProjectStore("u", structuredClone(server));
    loseAnswer = true;
    store.setSimultaneity({ simultaneityNote: "א" });
    await store.flush();
    loseAnswer = false;
    store.setSimultaneity({ simultaneityNote: "אב" });
    await store.flush();
    expect(store.getSnapshot().status).toBe("saved");
    expect(server.data.simultaneityNote).toBe("אב");
  });
  it("still stops when the same sheet was changed elsewhere", async () => {
    const store = new ProjectStore("u", structuredClone(server));
    server.data.sheets.transformer = sheet("900");
    server.revision++;
    store.setSheet("transformer", sheet("500"));
    await store.flush();
    expect(store.getSnapshot().status).toBe("conflict");
    expect(server.data.sheets.transformer.rows[0]!.values.p).toBe("900");
  });
});
