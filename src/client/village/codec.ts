import {
  emptyEconomy,
  PROJECTS,
  RESOURCE_KEYS,
  type EconomyState,
} from "./economy";
import { LANDMARKS, MAX_AWAY_MS, MAX_TIME, type VillageSave } from "./model";
import {
  emptyNarrative,
  availableQuest,
  meets,
  type NarrativeState,
} from "./narrative";
import { RESIDENT_IDS, CHOICES, QUESTS } from "./storyContent";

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
  if (typeof save.schemaVersion === "number" && save.schemaVersion > 4)
    throw new FutureSaveError(
      "This backup needs a newer Sidequest version. Keep it and update the app.",
    );
  if (
    save.schemaVersion !== 1 &&
    save.schemaVersion !== 2 &&
    save.schemaVersion !== 3 &&
    save.schemaVersion !== 4
  )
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
    ...(Number(save.schemaVersion) >= 3 ? ["economy"] : []),
    ...(save.schemaVersion === 4 ? ["narrative"] : []),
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
  const economy =
    Number(save.schemaVersion) >= 3
      ? validateEconomy(state.economy)
      : emptyEconomy();
  const inventory = {
    wood: integer(resources.wood, 100),
    stone: integer(resources.stone, 100),
    food: integer(resources.food, 100),
    goods: integer(resources.goods, 100),
  };
  const limit = economy.restored.includes("storehouse") ? 100 : 60;
  for (const key of RESOURCE_KEYS)
    if (inventory[key] > limit) {
      if (Number(save.schemaVersion) >= 3)
        throw new SaveFormatError(
          "Inventory exceeds this village's storage capacity.",
        );
      economy.pending[key] += inventory[key] - limit;
      inventory[key] = limit;
    }
  const narrative =
    save.schemaVersion === 4
      ? validateNarrative(state.narrative)
      : emptyNarrative();
  const storyState = { narrative, economy, resources: inventory };
  if (
    (narrative.introduced.includes("jun") &&
      !economy.restored.includes("cottage")) ||
    (narrative.evidence.length && !economy.restored.includes("cottage")) ||
    narrative.evidence.includes("lens") !==
      narrative.evidence.includes("seeds") ||
    narrative.completed.some((id) => {
      const q = QUESTS.find((q) => q.id === id)!;
      return (
        q.deferred ||
        !availableQuest(storyState, q) ||
        !q.objectives.every((o) => meets(storyState, o.condition))
      );
    })
  )
    throw new SaveFormatError("Invalid story prerequisites in backup.");
  return {
    format: "sidequest-tiny-village",
    schemaVersion: 4,
    contentVersion: 1,
    id: id(save.id),
    revision: integer(save.revision, 1_000_000_000),
    state: {
      narrative,
      economy,
      name: text(state.name, 32),
      seed: text(state.seed, 64),
      random,
      discoveries,
      resources: inventory,
      recentCommands,
      clock: {
        creditedThrough: integer(clock.creditedThrough, MAX_TIME),
        lastAwayMs: integer(clock.lastAwayMs, MAX_AWAY_MS),
      },
    },
  };
}
function validateNarrative(input: unknown): NarrativeState {
  const n = record(input);
  keys(n, ["introduced", "evidence", "choices", "completed"]);
  const list = (input: unknown, allowed: readonly string[]) => {
    if (
      !Array.isArray(input) ||
      input.length > allowed.length ||
      new Set(input).size !== input.length ||
      input.some((id) => typeof id !== "string" || !allowed.includes(id))
    )
      throw new SaveFormatError("Invalid story ID in backup.");
    return [...input] as string[];
  };
  const introduced = list(
    n.introduced,
    RESIDENT_IDS,
  ) as NarrativeState["introduced"];
  const evidence = list(n.evidence, [
    "letter",
    "lens",
    "seeds",
  ]) as NarrativeState["evidence"];
  const completed = list(
    n.completed,
    QUESTS.map((q) => q.id),
  );
  const choices = record(n.choices);
  keys(choices, Object.keys(CHOICES));
  if (
    Object.entries(choices).some(
      ([id, value]) =>
        !CHOICES[id as keyof typeof CHOICES].some((v) => v === value),
    ) ||
    introduced.includes("jun") !== Object.hasOwn(choices, "jun.garden")
  )
    throw new SaveFormatError("Invalid persistent conversation choice.");
  return {
    introduced,
    evidence,
    completed,
    choices: { ...choices } as NarrativeState["choices"],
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

function validateEconomy(input: unknown): EconomyState {
  const e = record(input);
  keys(e, Object.keys(emptyEconomy()));
  if (
    !Array.isArray(e.restored) ||
    e.restored.length > 8 ||
    new Set(e.restored).size !== e.restored.length ||
    e.restored.some((id) => !PROJECTS.some((p) => p.id === id))
  )
    throw new SaveFormatError("Invalid restored buildings.");
  const restored = e.restored as EconomyState["restored"];
  for (const project of PROJECTS)
    if (
      restored.includes(project.id) &&
      project.requires.some((id) => !restored.includes(id))
    )
      throw new SaveFormatError("Invalid building prerequisites.");
  for (const key of [
    "celebrated",
    "gardenAssigned",
    "workshopAssigned",
    "prepared",
  ])
    if (typeof e[key] !== "boolean")
      throw new SaveFormatError("Invalid economy flag.");
  const pending = record(e.pending);
  keys(pending, [...RESOURCE_KEYS]);
  const result: EconomyState = {
    restored: [...restored],
    celebrated: e.celebrated as boolean,
    gardenAssigned: e.gardenAssigned as boolean,
    workshopAssigned: e.workshopAssigned as boolean,
    prepared: e.prepared as boolean,
    queue: integer(e.queue, 10),
    gardenRemainder: integer(e.gardenRemainder, 59999),
    workshopRemainder: integer(e.workshopRemainder, 59999),
    pending: {
      wood: integer(pending.wood, 10000),
      stone: integer(pending.stone, 10000),
      food: integer(pending.food, 10000),
      goods: integer(pending.goods, 10000),
    },
  };
  if (
    ((result.gardenAssigned || result.gardenRemainder) &&
      !restored.includes("garden")) ||
    ((result.workshopAssigned || result.queue || result.workshopRemainder) &&
      !restored.includes("workshop")) ||
    (result.prepared && !restored.includes("bakery")) ||
    (result.celebrated && !restored.includes("lantern-square")) ||
    (result.workshopRemainder && !result.queue)
  )
    throw new SaveFormatError("Invalid work or progression state.");
  return result;
}
