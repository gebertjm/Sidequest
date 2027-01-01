import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { validateSave } from "./codec";
import type { VillageSave } from "./model";

export type Token = { generation: string; revision: number };
type Row = Token & { save: unknown };
interface VillageDB extends DBSchema {
  slots: { key: string; value: Row };
}
export type LoadedVillage = {
  token: Token | null;
  save: VillageSave | null;
  checkpoint: VillageSave | null;
  raw: unknown;
  problem: string;
};
export class ConflictError extends Error {
  constructor() {
    super(
      "Another tab changed this village. Load the latest village, then try again.",
    );
  }
}
export const sameToken = (a: Token | null, b: Token | null) =>
  a === b ||
  (!!a && !!b && a.generation === b.generation && a.revision === b.revision);
const validMetadata = (row: Row) =>
  typeof row.generation === "string" &&
  /^[\w-]{1,80}$/.test(row.generation) &&
  Number.isSafeInteger(row.revision) &&
  row.revision >= 0 &&
  row.revision <= 1_000_000_000;
const tokenOf = (row: Row | undefined): Token | null =>
  row
    ? {
        generation: typeof row.generation === "string" ? row.generation : "",
        revision: Number.isSafeInteger(row.revision) ? row.revision : -1,
      }
    : null;

export class VillageRepository {
  private connection?: Promise<IDBPDatabase<VillageDB>>;
  constructor(private readonly database = "sidequest-tiny-village") {}
  private open() {
    if (!this.connection) {
      this.connection = openDB<VillageDB>(this.database, 1, {
        upgrade(db) {
          db.createObjectStore("slots");
        },
        blocking: () => {
          void this.close();
        },
        terminated: () => {
          this.connection = undefined;
        },
      }).catch((error) => {
        this.connection = undefined;
        throw error;
      });
    }
    return this.connection;
  }
  async close() {
    const connection = this.connection;
    this.connection = undefined;
    (await connection)?.close();
  }
  async load(): Promise<LoadedVillage> {
    const db = await this.open();
    const tx = db.transaction("slots", "readonly");
    const [active, backup] = await Promise.all([
      tx.store.get("active"),
      tx.store.get("checkpoint"),
    ]);
    await tx.done;
    let checkpoint: VillageSave | null = null;
    try {
      if (backup) checkpoint = validateSave(backup.save);
    } catch {
      /* Keep raw records untouched. */
    }
    if (!active)
      return { token: null, save: null, checkpoint, raw: null, problem: "" };
    const token = tokenOf(active);
    try {
      if (!validMetadata(active))
        throw new Error(
          "The saved slot metadata is damaged. Export the stored backup, then explicitly import it or restore a checkpoint.",
        );
      const save = validateSave(active.save);
      if (save.revision !== active.revision)
        throw new Error("The saved revision is inconsistent.");
      return { token, save, checkpoint, raw: active.save, problem: "" };
    } catch (error) {
      return {
        token,
        save: null,
        checkpoint,
        raw: active.save,
        problem: (error as Error).message,
      };
    }
  }
  async write(
    expected: Token | null,
    candidate: VillageSave,
    replace: boolean,
  ): Promise<LoadedVillage> {
    const save = validateSave(candidate);
    const generation = replace ? crypto.randomUUID() : expected?.generation;
    if (!generation) throw new Error("Create a village first.");
    const db = await this.open();
    const tx = db.transaction("slots", "readwrite");
    // Observe tx.done immediately so an intentionally aborted transaction cannot
    // produce an unhandled rejection before the caller receives its real error.
    const done = tx.done;
    void done.catch(() => {});
    let checkpoint: VillageSave | null = null;
    try {
      const active = await tx.store.get("active");
      if (!sameToken(tokenOf(active), expected)) throw new ConflictError();
      if (!replace && active && !validMetadata(active))
        throw new Error(
          "Damaged save metadata requires an explicit replacement.",
        );
      if (
        !replace &&
        (!active ||
          save.revision !== active.revision + 1 ||
          validateSave(active.save).id !== save.id)
      )
        throw new Error("Invalid save transition.");
      if (active) {
        try {
          checkpoint = validateSave(active.save);
        } catch {
          /* Do not replace a good checkpoint with a damaged save. */
        }
      }
      if (checkpoint)
        await tx.store.put(
          {
            generation: active!.generation,
            revision: checkpoint.revision,
            save: checkpoint,
          },
          "checkpoint",
        );
      else {
        const backup = await tx.store.get("checkpoint");
        try {
          if (backup) checkpoint = validateSave(backup.save);
        } catch {
          /* Preserve it for diagnosis. */
        }
      }
      await tx.store.put(
        { generation, revision: save.revision, save },
        "active",
      );
      await done;
      return {
        token: { generation, revision: save.revision },
        save,
        checkpoint,
        raw: save,
        problem: "",
      };
    } catch (error) {
      try {
        tx.abort();
      } catch {
        /* Already failed or completed. */
      }
      await done.catch(() => {});
      throw error;
    }
  }
}
