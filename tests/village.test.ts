import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openDB } from "idb";
import {
  parseSave,
  serializeSave,
  validateSave,
  MAX_IMPORT_BYTES,
} from "../src/client/village/codec";
import {
  MAX_AWAY_MS,
  newVillage,
  transition,
} from "../src/client/village/model";
import {
  ConflictError,
  VillageRepository,
} from "../src/client/village/storage";
import { VillageSession } from "../src/client/village/session";
import {
  setAppUpdatePending,
  villageUpdateBlocked,
} from "../src/client/villageGuard";

const initial = () => newVillage("Merewick", "the-river", "village-1", 1000);
const repositories: VillageRepository[] = [];
function repository() {
  const name = `village-test-${crypto.randomUUID()}`;
  const repo = new VillageRepository(name);
  repositories.push(repo);
  return { repo, name };
}
afterEach(async () => {
  vi.restoreAllMocks();
  setAppUpdatePending(false);
  await Promise.all(repositories.splice(0).map((repo) => repo.close()));
});

describe("deterministic village model and backup format", () => {
  it("replays seeds/commands and persists discoveries once without spending supplies", () => {
    const command = {
      id: "inspect-1",
      type: "inspect",
      landmark: "cottage",
    } as const;
    const result = transition(initial(), command);
    expect(result).toEqual(transition(initial(), command));
    expect(result.state.resources).toEqual(initial().state.resources);
    expect(result.revision).toBe(1);
    expect(result.state.discoveries).toHaveLength(1);
    expect(transition(result, command)).toBe(result);
    expect(transition(result, { ...command, id: "inspect-2" })).toBe(result);
    expect(initial().state.discoveries).toEqual([]);
  });
  it("bounds elapsed time, never credits a backward/repeated timestamp, and explicitly rebases without rewards", () => {
    const advanced = transition(initial(), {
      id: "resume-1",
      type: "resume",
      now: MAX_AWAY_MS * 3,
    });
    expect(advanced.state.clock).toEqual({
      creditedThrough: MAX_AWAY_MS * 3,
      lastAwayMs: MAX_AWAY_MS,
    });
    expect(
      transition(advanced, { id: "resume-2", type: "resume", now: 1500 }),
    ).toBe(advanced);
    expect(
      transition(advanced, {
        id: "resume-3",
        type: "resume",
        now: MAX_AWAY_MS * 3,
      }),
    ).toBe(advanced);
    const rebased = transition(advanced, {
      id: "rebase-1",
      type: "rebase-clock",
      now: 2000,
    });
    expect(rebased.state.clock).toEqual({
      creditedThrough: 2000,
      lastAwayMs: 0,
    });
    expect(rebased.state.resources).toEqual(initial().state.resources);
  });
  it("roundtrips strictly and migrates the documented prerelease format without changing discoveries", () => {
    const save = transition(initial(), {
      id: "look",
      type: "inspect",
      landmark: "landing",
    });
    expect(parseSave(serializeSave(save))).toEqual(save);
    const { clock, economy, narrative, ...oldState } = save.state;
    const old = {
      ...save,
      schemaVersion: 1,
      state: { ...oldState, lastSeen: clock.creditedThrough },
    };
    expect(validateSave(old)).toEqual(save);
    expect(old.schemaVersion).toBe(1);
  });
  it.each([
    ["malformed", "not-json"],
    ["future schema", JSON.stringify({ ...initial(), schemaVersion: 50 })],
    ["future content", JSON.stringify({ ...initial(), contentVersion: 50 })],
    ["wrong game", JSON.stringify({ ...initial(), format: "other" })],
    [
      "negative resources",
      JSON.stringify({
        ...initial(),
        state: {
          ...initial().state,
          resources: { wood: -1, stone: 0, food: 0, goods: 0 },
        },
      }),
    ],
    [
      "unknown fields",
      JSON.stringify({
        ...initial(),
        state: { ...initial().state, script: "untrusted" },
      }),
    ],
    [
      "unknown entity",
      JSON.stringify({
        ...initial(),
        state: {
          ...initial().state,
          discoveries: [{ id: "elsewhere", variant: 0 }],
        },
      }),
    ],
    [
      "duplicate discoveries",
      JSON.stringify({
        ...initial(),
        state: {
          ...initial().state,
          discoveries: [
            { id: "cottage", variant: 0 },
            { id: "cottage", variant: 1 },
          ],
        },
      }),
    ],
    ["missing fields", JSON.stringify({ ...initial(), state: {} })],
    ["oversized", " ".repeat(MAX_IMPORT_BYTES + 1)],
  ])("rejects %s backups before any storage operation", (_label, input) => {
    expect(() => parseSave(input)).toThrow();
  });
});

describe("transactional village saves", () => {
  it("retains a recoverable checkpoint and reads the same acknowledged state through another connection", async () => {
    const { repo, name } = repository();
    const first = await repo.write(null, initial(), true);
    const changed = transition(first.save!, {
      id: "one",
      type: "inspect",
      landmark: "cottage",
    });
    await repo.write(first.token, changed, false);
    const other = new VillageRepository(name);
    repositories.push(other);
    const loaded = await other.load();
    expect(loaded.save).toEqual(changed);
    expect(loaded.checkpoint).toEqual(initial());
  });
  it("rejects simultaneous stale writes and stale imports, even when imported revisions coincide", async () => {
    const { repo } = repository();
    const first = await repo.write(null, initial(), true);
    const winner = await repo.write(
      first.token,
      transition(initial(), {
        id: "win",
        type: "inspect",
        landmark: "landing",
      }),
      false,
    );
    await expect(
      repo.write(
        first.token,
        transition(initial(), {
          id: "lose",
          type: "inspect",
          landmark: "cottage",
        }),
        false,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(
      repo.write(first.token, initial(), true),
    ).rejects.toBeInstanceOf(ConflictError);
    const imported = await repo.write(winner.token, winner.save!, true);
    expect(imported.token!.revision).toBe(winner.token!.revision);
    expect(imported.token!.generation).not.toBe(winner.token!.generation);
    await expect(
      repo.write(
        winner.token,
        transition(winner.save!, {
          id: "stale",
          type: "inspect",
          landmark: "cottage",
        }),
        false,
      ),
    ).rejects.toBeInstanceOf(ConflictError);
    expect((await repo.load()).save).toEqual(winner.save);
  });
  it("aborts checkpoint and active writes together on a failed active put", async () => {
    const { repo } = repository();
    const first = await repo.write(null, initial(), true);
    const before = await repo.load();
    const original = IDBObjectStore.prototype.put;
    vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(
      function (value, key) {
        if (key === "active")
          throw new DOMException("Storage full", "QuotaExceededError");
        return original.call(this, value, key);
      },
    );
    await expect(
      repo.write(
        first.token,
        transition(initial(), {
          id: "one",
          type: "inspect",
          landmark: "cottage",
        }),
        false,
      ),
    ).rejects.toThrow();
    expect(await repo.load()).toEqual(before);
  });
  it("keeps damaged/future records, exposes their raw backup and recovers only through an explicit replacement", async () => {
    const { repo, name } = repository();
    const first = await repo.write(null, initial(), true);
    await repo.write(
      first.token,
      transition(initial(), {
        id: "one",
        type: "inspect",
        landmark: "cottage",
      }),
      false,
    );
    const db = await openDB(name);
    const active = await db.get("slots", "active");
    active.save.schemaVersion = 90;
    await db.put("slots", active, "active");
    db.close();
    const loaded = await repo.load();
    expect(loaded.save).toBeNull();
    expect(loaded.problem).toContain("newer");
    expect(loaded.raw).toEqual(active.save);
    expect(loaded.checkpoint).toEqual(initial());
    const recovered = await repo.write(loaded.token, loaded.checkpoint!, true);
    expect(recovered.save).toEqual(initial());
    expect(recovered.token!.generation).not.toBe(loaded.token!.generation);
  });
  it("loads a legacy stored save and commits its migration with the next command", async () => {
    const { repo, name } = repository();
    const first = await repo.write(null, initial(), true);
    const db = await openDB(name);
    const { clock, economy, narrative, ...state } = initial().state;
    await db.put(
      "slots",
      {
        ...first.token,
        save: {
          ...initial(),
          schemaVersion: 1,
          state: { ...state, lastSeen: clock.creditedThrough },
        },
      },
      "active",
    );
    const loaded = await repo.load();
    expect(loaded.save).toEqual(initial());
    await repo.write(
      loaded.token,
      transition(loaded.save!, { id: "migrate", type: "resume", now: 2000 }),
      false,
    );
    expect((await db.get("slots", "active")).save.schemaVersion).toBe(4);
    db.close();
  });
  it("exposes broken generation metadata as recoverable instead of trapping healthy-looking saves", async () => {
    const { repo, name } = repository();
    await repo.write(null, initial(), true);
    const db = await openDB(name);
    const row = await db.get("slots", "active");
    row.generation = "";
    await db.put("slots", row, "active");
    const broken = await repo.load();
    expect(broken.save).toBeNull();
    expect(broken.problem).toContain("metadata");
    expect(broken.raw).toEqual(initial());
    expect((await db.get("slots", "active")).generation).toBe("");
    expect(
      (await repo.write(broken.token, validateSave(broken.raw), true)).save,
    ).toEqual(initial());
    db.close();
  });
});

describe("session save acknowledgments", () => {
  it("keeps failed changes separate, blocks updates and can retry without duplicate discoveries", async () => {
    const { repo } = repository();
    const session = new VillageSession(repo, () => 1000);
    await session.open();
    await session.create("Merewick", "seed");
    const saved = session.getSnapshot().save;
    vi.spyOn(repo, "write").mockRejectedValueOnce(
      new DOMException("Storage full", "QuotaExceededError"),
    );
    await session.inspect("cottage");
    expect(session.getSnapshot().save).toEqual(saved);
    expect(session.getSnapshot().draft!.state.discoveries).toHaveLength(1);
    expect(session.getSnapshot().error).toContain("not saved");
    expect(villageUpdateBlocked()).toBe(true);
    await session.retry();
    expect(session.getSnapshot().save!.state.discoveries).toHaveLength(1);
    expect(session.getSnapshot().draft).toBeNull();
    expect(villageUpdateBlocked()).toBe(false);
  });
  it("rejects a stale session command, loads the winner and asks for an explicit retry", async () => {
    const { repo } = repository();
    const first = await repo.write(null, initial(), true);
    const session = new VillageSession(repo, () => 1000);
    await session.open();
    await repo.write(
      first.token,
      transition(initial(), {
        id: "other",
        type: "inspect",
        landmark: "landing",
      }),
      false,
    );
    await session.inspect("cottage");
    expect(session.getSnapshot().error).toContain("latest save is loaded");
    expect(
      session.getSnapshot().save!.state.discoveries.map((item) => item.id),
    ).toEqual(["landing"]);
    await session.inspect("cottage");
    expect(session.getSnapshot().save!.state.discoveries).toHaveLength(2);
  });
  it.each([false, true])(
    "keeps a failed imported recovery when retry conflicts (load failure: %s)",
    async (failLoad) => {
      const { repo } = repository();
      const first = await repo.write(null, initial(), true);
      const session = new VillageSession(repo, () => 1000);
      await session.open();
      const recovery = newVillage(
        "Imported recovery",
        "other",
        "recovery-village",
        1000,
      );
      vi.spyOn(repo, "write").mockRejectedValueOnce(new Error("Full"));
      await session.replace(recovery);
      expect(session.getSnapshot().draft).toEqual(recovery);
      await repo.write(
        first.token,
        transition(initial(), {
          id: "other",
          type: "inspect",
          landmark: "landing",
        }),
        false,
      );
      if (failLoad)
        vi.spyOn(repo, "load").mockRejectedValueOnce(new Error("Unavailable"));
      await session.retry();
      expect(session.getSnapshot().draft).toEqual(recovery);
      expect(session.getSnapshot().retryable).toBe(false);
      expect(session.getSnapshot().error).toContain("backup");
      expect(villageUpdateBlocked()).toBe(true);
      session.discardDraft();
      await session.refresh();
      expect(
        session.getSnapshot().save!.state.discoveries.map((item) => item.id),
      ).toEqual(["landing"]);
      expect(villageUpdateBlocked()).toBe(false);
    },
  );
  it("does not begin a mutation or a visibility-resume save while an app update is activating", async () => {
    const { repo } = repository();
    const session = new VillageSession(repo, () => 1000);
    await session.open();
    await session.create("Merewick", "seed");
    const before = session.getSnapshot().save;
    setAppUpdatePending(true);
    await session.inspect("cottage");
    await session.resume();
    expect((await repo.load()).save).toEqual(before);
    setAppUpdatePending(false);
    await session.inspect("cottage");
    expect((await repo.load()).save!.state.discoveries).toHaveLength(1);
  });
});
