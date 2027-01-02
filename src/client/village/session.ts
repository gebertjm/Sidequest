import type { EconomyAction } from "./economy";
import type { NarrativeAction } from "./narrative";
import {
  appUpdatePending,
  setVillageUpdateBlocked,
  villageUpdateBlocked,
} from "../villageGuard";
import { validateSave } from "./codec";
import {
  newVillage,
  transition,
  type Command,
  type Landmark,
  type VillageSave,
} from "./model";
import {
  ConflictError,
  VillageRepository,
  type LoadedVillage,
  type Token,
} from "./storage";

type Attempt = {
  expected: Token | null;
  candidate: VillageSave;
  replace: boolean;
};
export type SessionState = LoadedVillage & {
  ready: boolean;
  busy: boolean;
  externalChange: boolean;
  error: string;
  message: string;
  draft: VillageSave | null;
  retryable: boolean;
};
const empty: SessionState = {
  token: null,
  save: null,
  checkpoint: null,
  raw: null,
  problem: "",
  ready: false,
  busy: false,
  externalChange: false,
  error: "",
  message: "",
  draft: null,
  retryable: false,
};

// One session per page survives hash navigation. Only committed snapshots are
// presented as saved; a failed candidate remains separately exportable in memory.
export class VillageSession {
  private state: SessionState = { ...empty };
  private listeners = new Set<() => void>();
  private attempt: Attempt | null = null;
  private opening?: Promise<void>;
  private channel?: BroadcastChannel;
  constructor(
    private readonly repository = new VillageRepository(),
    private readonly now = () => Date.now(),
  ) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private set(patch: Partial<SessionState>) {
    this.state = { ...this.state, ...patch };
    setVillageUpdateBlocked(this.state.busy || !!this.state.draft);
    for (const listener of this.listeners) listener();
  }
  connect() {
    if (typeof BroadcastChannel !== "undefined") {
      try {
        this.channel = new BroadcastChannel("sidequest-tiny-village");
        this.channel.onmessage = () => this.set({ externalChange: true });
      } catch {
        /* Transaction tokens still protect tabs without this hint. */
      }
    }
    addEventListener("beforeunload", (event) => {
      if (villageUpdateBlocked()) {
        event.preventDefault();
        event.returnValue = "";
      }
    });
    addEventListener("pageshow", () => {
      if (this.state.ready) void this.resume();
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void this.resume();
    });
  }
  open() {
    if (this.state.ready) return Promise.resolve();
    return (this.opening ??= this.refresh().finally(() => {
      this.opening = undefined;
    }));
  }
  async refresh() {
    if (this.state.busy || this.state.draft || appUpdatePending()) return;
    this.set({ busy: true, error: "", message: "" });
    try {
      const loaded = await this.repository.load();
      this.set({ ...loaded, ready: true, externalChange: false });
    } catch {
      this.set({
        error:
          "Device storage could not be opened. Retry loading; existing records have not been reset.",
        ready: false,
      });
    } finally {
      this.set({ busy: false });
    }
  }
  private available() {
    return (
      this.state.ready &&
      !this.state.busy &&
      !this.state.draft &&
      !this.state.externalChange &&
      !appUpdatePending()
    );
  }
  private async perform(attempt: Attempt) {
    if (this.state.busy || appUpdatePending()) return;
    const recovery = this.state.draft;
    this.attempt = attempt;
    this.set({ busy: true, error: "", message: "" });
    try {
      const loaded = await this.repository.write(
        attempt.expected,
        attempt.candidate,
        attempt.replace,
      );
      this.attempt = null;
      this.set({
        ...loaded,
        ready: true,
        draft: null,
        retryable: false,
        externalChange: false,
        message: "Village saved on this device.",
      });
      try {
        this.channel?.postMessage({ changed: true });
      } catch {
        /* The save already committed. */
      }
    } catch (error) {
      if (error instanceof ConflictError) {
        this.attempt = null;
        try {
          const loaded = await this.repository.load();
          this.set({
            ...loaded,
            draft: recovery,
            retryable: false,
            externalChange: !!recovery,
            error: recovery
              ? "Another tab changed this village. Your unsaved recovery backup has been kept. Export it, then discard the unsaved change and load the latest village. Reimport only after reviewing the replacement."
              : "Another tab changed this village. The latest save is loaded; please retry your action.",
          });
        } catch {
          this.set({
            draft: recovery ?? attempt.candidate,
            retryable: false,
            externalChange: true,
            error:
              "Another tab changed the village and the latest save could not be loaded. Export the recovery backup, discard the unsaved change, then retry loading before playing.",
          });
        }
      } else {
        this.set({
          draft: attempt.candidate,
          retryable: true,
          error:
            "This change was not saved. Your previous save is intact. Retry saving or export the unsaved recovery backup before closing the app.",
        });
      }
    } finally {
      this.set({ busy: false });
    }
  }
  async create(name: string, seed: string) {
    if (!this.available() || this.state.token) return;
    try {
      const candidate = validateSave(
        newVillage(name, seed, crypto.randomUUID(), this.now()),
      );
      await this.perform({ expected: null, candidate, replace: true });
    } catch (error) {
      this.set({ error: (error as Error).message });
    }
  }
  private async command(command: Command) {
    if (!this.available() || !this.state.save || !this.state.token) return;
    try {
      const candidate = transition(this.state.save, command);
      if (candidate === this.state.save) return;
      await this.perform({
        expected: this.state.token,
        candidate,
        replace: false,
      });
    } catch (error) {
      this.set({ error: (error as Error).message });
    }
  }
  economy(action: EconomyAction) {
    return this.command({
      id: crypto.randomUUID(),
      type: "economy",
      action,
      now: this.now(),
    });
  }
  narrative(action: NarrativeAction) {
    return this.command({
      id: crypto.randomUUID(),
      type: "narrative",
      action,
      now: this.now(),
    });
  }
  inspect(landmark: Landmark) {
    return this.command({ id: crypto.randomUUID(), type: "inspect", landmark });
  }
  resume() {
    return this.command({
      id: crypto.randomUUID(),
      type: "resume",
      now: this.now(),
    });
  }
  rebaseClock() {
    return this.command({
      id: crypto.randomUUID(),
      type: "rebase-clock",
      now: this.now(),
    });
  }
  async replace(save: VillageSave) {
    if (!this.available()) return;
    await this.perform({
      expected: this.state.token,
      candidate: validateSave(save),
      replace: true,
    });
  }
  async retry() {
    if (this.attempt && !this.state.busy) await this.perform(this.attempt);
  }
  discardDraft() {
    if (this.state.busy) return;
    this.attempt = null;
    this.set({
      draft: null,
      retryable: false,
      error: "",
      message: "Unsaved change discarded. Your stored village was kept.",
    });
  }
}
export const villageSession = new VillageSession();
if (typeof window !== "undefined") villageSession.connect();
