import { LANDMARKS, MAX_AWAY_MS, MAX_TIME, type VillageSave } from "./model";

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export class SaveFormatError extends Error {}
export class FutureSaveError extends SaveFormatError {}
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SaveFormatError("The backup contains an invalid object.");
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(value).some((key) => !allowed.includes(key)))
    throw new SaveFormatError(
      "The backup has unsupported fields. Keep it and use a compatible app version.",
    );
}
function text(value: unknown, max: number) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u001f\u007f]/.test(value)
  )
    throw new SaveFormatError("The backup contains invalid text.");
  return value;
}
function id(value: unknown) {
  const result = text(value, 80);
  if (!/^[\w-]+$/.test(result))
    throw new SaveFormatError("The backup contains an invalid ID.");
  return result;
}
function integer(value: unknown, max: number) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > max
  )
    throw new SaveFormatError("The backup contains an invalid number.");
  return value;
}

// Version 1 is the prerelease fixture format: a lastSeen timestamp instead of clock.
// This migration is pure; a write is made only by the repository's transaction.
export function validateSave(input: unknown): VillageSave {
  const save = record(input);
  if (save.format !== "sidequest-tiny-village")
    throw new SaveFormatError("Choose a Tiny Village backup.");
  if (typeof save.schemaVersion === "number" && save.schemaVersion > 2)
    throw new FutureSaveError(
      "This backup needs a newer Sidequest version. Keep it and update the app.",
    );
  if (save.schemaVersion !== 1 && save.schemaVersion !== 2)
    throw new SaveFormatError("Unsupported backup version.");
  if (save.contentVersion !== 1)
    throw new FutureSaveError(
      "This village uses newer or unsupported game content. Keep the backup.",
    );
  keys(save, [
    "format",
    "schemaVersion",
    "contentVersion",
    "id",
    "revision",
    "state",
  ]);
  const state = record(save.state);
  keys(state, [
    "name",
    "seed",
    "random",
    "discoveries",
    "resources",
    "recentCommands",
    save.schemaVersion === 1 ? "lastSeen" : "clock",
  ]);
  const resources = record(state.resources);
  keys(resources, ["wood", "stone", "food", "goods"]);
  if (
    !Array.isArray(state.discoveries) ||
    state.discoveries.length > LANDMARKS.length
  )
    throw new SaveFormatError("Invalid discoveries.");
  const discoveries = state.discoveries.map((value) => {
    const item = record(value);
    keys(item, ["id", "variant"]);
    if (!LANDMARKS.includes(item.id as (typeof LANDMARKS)[number]))
      throw new SaveFormatError("Unknown landmark in backup.");
    return {
      id: item.id as (typeof LANDMARKS)[number],
      variant: integer(item.variant, 2),
    };
  });
  if (new Set(discoveries.map((item) => item.id)).size !== discoveries.length)
    throw new SaveFormatError("Duplicate discoveries.");
  if (!Array.isArray(state.recentCommands) || state.recentCommands.length > 128)
    throw new SaveFormatError("Invalid command history.");
  const recentCommands = state.recentCommands.map(id);
  if (new Set(recentCommands).size !== recentCommands.length)
    throw new SaveFormatError("Duplicate commands.");
  const clock =
    save.schemaVersion === 1
      ? { creditedThrough: integer(state.lastSeen, MAX_TIME), lastAwayMs: 0 }
      : record(state.clock);
  keys(clock, ["creditedThrough", "lastAwayMs"]);
  const random = integer(state.random, 0xffffffff);
  if (!random) throw new SaveFormatError("Invalid random state.");
  return {
    format: "sidequest-tiny-village",
    schemaVersion: 2,
    contentVersion: 1,
    id: id(save.id),
    revision: integer(save.revision, 1_000_000_000),
    state: {
      name: text(state.name, 32),
      seed: text(state.seed, 64),
      random,
      discoveries,
      resources: {
        wood: integer(resources.wood, 100),
        stone: integer(resources.stone, 100),
        food: integer(resources.food, 100),
        goods: integer(resources.goods, 100),
      },
      recentCommands,
      clock: {
        creditedThrough: integer(clock.creditedThrough, MAX_TIME),
        lastAwayMs: integer(clock.lastAwayMs, MAX_AWAY_MS),
      },
    },
  };
}
export function parseSave(source: string): VillageSave {
  if (new TextEncoder().encode(source).byteLength > MAX_IMPORT_BYTES)
    throw new SaveFormatError("Choose a backup smaller than 5 MiB.");
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new SaveFormatError(
      "This file is not valid JSON. Your current village was not changed.",
    );
  }
  return validateSave(value);
}
export function serializeSave(save: VillageSave) {
  return JSON.stringify(validateSave(save), null, 2);
}
