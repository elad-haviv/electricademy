import { currentChoices } from "./consent/store";
import {
  addPanel,
  checkRow,
  deletePanel,
  deleteRow,
  dropIfBlank,
  duplicateRow,
  incompleteRows,
  isBlank,
  moveRow,
  pasteRange,
  setCell,
  setPanel,
  toDraftTable,
  toFileData,
  type DraftTable,
  type RowField,
} from "./projectDraft";
import type { ProjectCircuit, ProjectFileData, ProjectFileState, ProjectPanel } from "./projectFile";
import { saveCircuitCard, saveLoadTable, type SaveResult } from "./projectFileActions";

/**
 * The learner's project file in the browser: one copy that the load table, the circuit card and the file
 * panel all read. The load table saves itself; saves go out one at a time, each on the revision the last one
 * returned, and an answer from the server never replaces what is being typed.
 */

const DRAFT_KEY = "electricademy.project-draft.v1";
const SAVE_DELAY_MS = 800;
const RETRY_DELAY_MS = 6000;
const HISTORY = 20;

/** `idle`: nothing was changed since the file was read. */
export type SaveStatus = "idle" | "waiting" | "saving" | "saved" | "error" | "conflict";

export interface ProjectSnapshot {
  table: DraftTable;
  /** The file as it stands on the page: complete rows, saved or not, and the saved circuit cards. */
  live: ProjectFileData;
  status: SaveStatus;
  /** Why the last save failed. */
  message: string;
  signedOut: boolean;
  canUndo: boolean;
  incomplete: number;
  /** Rows started, complete or not. */
  started: number;
  /** The first complete row of a new table, until the learner has calculated its current or asked to see it. */
  askKey: string | null;
}

interface StoredDraft {
  user: string;
  revision: number;
  table: DraftTable;
}

export class ProjectStore {
  private base: ProjectFileData;
  revision: number;
  private table: DraftTable;
  private history: DraftTable[] = [];
  private lastTag = "";
  private status: SaveStatus = "idle";
  private message = "";
  private signedOut = false;
  private dirty = false;
  private saving: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private theirs: ProjectFileState | null = null;
  private asking: boolean;
  private askKey: string | null = null;
  private restored = false;
  private listeners = new Set<() => void>();
  private snapshot: ProjectSnapshot;

  /** `user` null: a sandbox, kept in memory only. */
  constructor(
    private readonly user: string | null,
    initial: ProjectFileState,
  ) {
    this.base = initial.data;
    this.revision = initial.revision;
    this.table = toDraftTable(initial.data);
    this.asking = user !== null && initial.data.loads.length === 0;
    this.snapshot = this.build();
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  getSnapshot = () => this.snapshot;

  get unsaved(): boolean {
    return this.dirty || this.saving !== null || this.status === "conflict" || this.snapshot.incomplete > 0;
  }
  /** Closing the page now would lose something: a save on its way, or incomplete rows this browser may not keep. */
  get wouldLose(): boolean {
    return this.user !== null && (this.dirty || this.saving !== null || this.status === "conflict" || (this.snapshot.incomplete > 0 && !currentChoices().functional));
  }

  private build(): ProjectSnapshot {
    if (this.asking) {
      const complete = (key: string | null) => this.table.rows.some((r) => r.key === key && checkRow(r).load);
      if (!complete(this.askKey)) this.askKey = this.table.rows.find((r) => checkRow(r).load)?.key ?? null;
    }
    return {
      table: this.table,
      live: toFileData(this.table, this.base, "live"),
      status: this.status,
      message: this.message,
      signedOut: this.signedOut,
      canUndo: this.history.length > 0,
      incomplete: incompleteRows(this.table).length,
      started: this.table.rows.filter((r) => !isBlank(r)).length,
      askKey: this.asking ? this.askKey : null,
    };
  }
  private emit() {
    this.snapshot = this.build();
    for (const l of this.listeners) l();
  }

  /* ---------- Editing ---------- */

  /** `tag`: consecutive changes with the same tag, such as the letters typed into one cell, are undone together. */
  private change(next: DraftTable, tag: string) {
    if (next === this.table) return;
    if (tag === "" || tag !== this.lastTag) this.history = [...this.history.slice(1 - HISTORY), this.table];
    this.lastTag = tag;
    this.table = next;
    this.touched();
  }
  private touched() {
    if (this.user !== null) {
      this.dirty = true;
      if (this.status !== "conflict") this.status = this.saving ? "saving" : "waiting";
      this.persist();
      this.schedule(SAVE_DELAY_MS);
    }
    this.emit();
  }

  setCell = (key: string, field: RowField, value: string) => this.change(setCell(this.table, key, field, value), `${key}.${field}`);
  deleteRow = (key: string) => this.change(deleteRow(this.table, key), "");
  moveRow = (key: string, panel: string) => this.change(moveRow(this.table, key, panel), "");
  duplicateRow = (key: string): string => {
    const copy = duplicateRow(this.table, key);
    this.change(copy.table, "");
    return copy.key;
  };
  addPanel = (): string => {
    const { table, id } = addPanel(this.table);
    this.change(table, "");
    return id;
  };
  setPanel = (id: string, patch: Partial<Omit<ProjectPanel, "id">>) => this.change(setPanel(this.table, id, patch), patch.name === undefined ? "" : `${id}.name`);
  deletePanel = (id: string) => this.change(deletePanel(this.table, id), "");
  setSimultaneity = (patch: Partial<Pick<DraftTable, "simultaneity" | "simultaneityNote">>) => this.change({ ...this.table, ...patch }, Object.keys(patch).join());
  paste = (key: string, field: RowField, cells: string[][]) => {
    const { table, rows, toFix } = pasteRange(this.table, key, field, cells);
    this.change(table, "");
    return { rows, toFix };
  };
  undo = () => {
    const previous = this.history.at(-1);
    if (!previous) return;
    this.history = this.history.slice(0, -1);
    this.lastTag = "";
    this.table = previous;
    this.touched();
  };
  /** The learner left a row: drop it if they typed nothing, and save now rather than in a moment. */
  leaveRow = (key: string) => {
    this.lastTag = "";
    const next = dropIfBlank(this.table, key);
    if (next !== this.table) {
      this.table = next;
      this.emit();
    }
    void this.flush();
  };
  currentShown = () => {
    this.asking = false;
    this.emit();
  };

  /* ---------- Saving ---------- */

  private schedule(ms: number) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  /** Saves what is waiting; resolves when nothing more can be saved now. */
  flush = async (): Promise<void> => {
    clearTimeout(this.timer);
    while (this.saving) await this.saving;
    if (this.user === null || !this.dirty || this.status === "conflict") return;
    this.saving = this.saveTable().finally(() => {
      this.saving = null;
    });
    await this.saving;
    if (this.dirty && this.status !== "error") return this.flush();
  };

  private async saveTable(): Promise<void> {
    const sent = toFileData(this.table, this.base, "save");
    const part = (d: ProjectFileData) => JSON.stringify([d.panels, d.loads, d.simultaneity, d.simultaneityNote]);
    this.dirty = false;
    if (part(sent) === part(this.base)) {
      this.status = "saved";
      return this.emit();
    }
    this.status = "saving";
    this.emit();
    let result: SaveResult | null = null;
    try {
      result = await saveLoadTable({ baseRevision: this.revision, panels: sent.panels, loads: sent.loads, simultaneity: sent.simultaneity, simultaneityNote: sent.simultaneityNote });
    } catch {
      /* no connection, or the server did not answer */
    }
    if (result?.ok) {
      this.accept(result.state);
      this.status = this.dirty ? "waiting" : "saved";
      this.message = "";
      this.signedOut = false;
    } else {
      this.dirty = true;
      if (result?.error === "conflict" && result.state) this.conflict(result.state);
      else {
        this.status = "error";
        this.signedOut = result?.error === "signed-out";
        this.message = result?.message ?? "אין חיבור לשרת. ננסה שוב בעוד כמה שניות.";
        if (!result) this.schedule(RETRY_DELAY_MS);
      }
    }
    this.persist();
    this.emit();
  }

  /** The saved file as the server returned it. The table on the page stays as it is. */
  private accept(state: ProjectFileState) {
    this.base = state.data;
    this.revision = state.revision;
  }
  private conflict(state: ProjectFileState) {
    this.theirs = state;
    this.status = "conflict";
  }
  /** After a conflict: keep what is typed here, or take the file saved elsewhere. */
  resolve = (keep: "mine" | "theirs") => {
    const theirs = this.theirs;
    if (!theirs) return;
    this.theirs = null;
    this.accept(theirs);
    this.status = "saved";
    if (keep === "theirs") {
      this.history = [...this.history.slice(1 - HISTORY), this.table];
      this.lastTag = "";
      this.table = toDraftTable(theirs.data);
      this.dirty = false;
      this.persist();
      this.emit();
    } else {
      this.dirty = true;
      void this.flush();
    }
  };

  /** Saves one circuit card, after whatever the load table still has to save. */
  saveCard = async (circuit: Omit<ProjectCircuit, "loadsRevision" | "savedAt">): Promise<{ ok: boolean; message: string }> => {
    await this.flush();
    if (this.status === "conflict" || this.status === "error") return { ok: false, message: this.message || "התיק השתנה במכשיר אחר. טענו את הדף מחדש, ושמרו שוב." };
    let result: SaveResult | null = null;
    const request = saveCircuitCard({ baseRevision: this.revision, circuit }).then(
      (r) => void (result = r),
      () => undefined,
    );
    this.saving = request;
    await request;
    this.saving = null;
    // Assigned in the callback above, which the compiler does not follow.
    const done = result as SaveResult | null;
    if (!done) return { ok: false, message: "אין חיבור לשרת. הכרטיס לא נשמר, נסו שוב." };
    if (done.ok) this.accept(done.state);
    else if (done.state) {
      // The card's own form keeps what was typed; the file under it is brought up to date, so a second save works.
      if (this.dirty || this.snapshot.incomplete > 0) this.conflict(done.state);
      else {
        this.accept(done.state);
        this.table = toDraftTable(done.state.data);
      }
    }
    this.emit();
    return done.ok ? { ok: true, message: "" } : { ok: false, message: `${done.message} הכרטיס לא נשמר. בדקו ושמרו שוב.` };
  };

  /* ---------- Incomplete rows, kept in this browser ---------- */

  private persist() {
    if (this.user === null || typeof window === "undefined" || !currentChoices().functional) return;
    try {
      if (!this.dirty && incompleteRows(this.table).length === 0) window.localStorage.removeItem(DRAFT_KEY);
      else window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ user: this.user, revision: this.revision, table: this.table } satisfies StoredDraft));
    } catch {
      /* storage blocked: the rows live as long as the page */
    }
  }

  /** Brings back rows that were left incomplete in this browser. Runs once, after the page is interactive. */
  restore = () => {
    if (this.restored || this.user === null) return;
    this.restored = true;
    try {
      const raw = currentChoices().functional ? window.localStorage.getItem(DRAFT_KEY) : null;
      const draft = raw ? (JSON.parse(raw) as StoredDraft) : null;
      if (!draft || draft.user !== this.user || this.dirty) return;
      if (draft.revision === this.revision) this.table = draft.table;
      else {
        // The file moved on since: bring back only the rows it never had.
        const rows = draft.table.rows.filter((r) => r.last === null && !isBlank(r) && this.table.panels.some((p) => p.id === r.panel) && !this.table.rows.some((x) => x.id === r.id || x.key === r.key));
        if (rows.length === 0) return;
        this.table = { ...this.table, rows: [...this.table.rows, ...rows], seq: Math.max(this.table.seq, draft.table.seq) };
      }
      this.dirty = true;
      this.schedule(SAVE_DELAY_MS);
      this.emit();
    } catch {
      /* unreadable draft: start from the saved file */
    }
  };
}

let shared: { user: string; store: ProjectStore } | null = null;

/** The signed-in learner's store. In the browser it lives across lessons, so a save on its way survives moving to the next page. */
export function projectStoreFor(user: string, initial: ProjectFileState): ProjectStore {
  if (typeof window === "undefined") return new ProjectStore(user, initial);
  if (shared?.user === user && (shared.store.revision >= initial.revision || shared.store.unsaved)) return shared.store;
  shared = { user, store: new ProjectStore(user, initial) };
  return shared.store;
}
