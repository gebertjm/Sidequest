import {
  emptyEconomy,
  settleEconomy,
  applyEconomy,
  type EconomyState,
  type EconomyAction,
} from "./economy";
import {
  emptyNarrative,
  applyNarrative,
  type NarrativeState,
  type NarrativeAction,
} from "./narrative";
export const LANDMARKS = ["cottage", "landing", "lantern-square"] as const;
export type Landmark = (typeof LANDMARKS)[number];
export const MAX_AWAY_MS = 8 * 60 * 60 * 1000;
export const MAX_TIME = 8_640_000_000_000_000;
export type VillageSave = {
  format: "sidequest-tiny-village";
  schemaVersion: 4;
  contentVersion: 1;
  id: string;
  revision: number;
  state: {
    narrative: NarrativeState;
    economy: EconomyState;
    name: string;
    seed: string;
    random: number;
    discoveries: { id: Landmark; variant: number }[];
    resources: { wood: number; stone: number; food: number; goods: number };
    clock: { creditedThrough: number; lastAwayMs: number };
    recentCommands: string[];
  };
};
export type Command =
  | { id: string; type: "inspect"; landmark: Landmark }
  | { id: string; type: "resume" | "rebase-clock"; now: number }
  | { id: string; type: "economy"; action: EconomyAction; now: number }
  | { id: string; type: "narrative"; action: NarrativeAction; now: number };

export function seedNumber(seed: string) {
  let value = 2166136261;
  for (const character of seed)
    value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return value >>> 0 || 1;
}
function randomNext(value: number) {
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}
export function newVillage(
  name: string,
  seed: string,
  id: string,
  now: number,
): VillageSave {
  return {
    format: "sidequest-tiny-village",
    schemaVersion: 4,
    contentVersion: 1,
    id,
    revision: 0,
    state: {
      narrative: emptyNarrative(),
      economy: emptyEconomy(),
      name: name.trim(),
      seed,
      random: seedNumber(seed),
      discoveries: [],
      resources: { wood: 6, stone: 4, food: 3, goods: 0 },
      clock: { creditedThrough: now, lastAwayMs: 0 },
      recentCommands: [],
    },
  };
}

// Browser time/randomness enter only as explicit inputs, never inside transitions.
export function transition(save: VillageSave, command: Command): VillageSave {
  if (!/^[\w-]{1,80}$/.test(command.id)) throw new Error("Invalid command ID.");
  if (save.state.recentCommands.includes(command.id)) return save;
  const state = structuredClone(save.state);
  if (command.type === "inspect") {
    if (!LANDMARKS.includes(command.landmark))
      throw new Error("Unknown landmark.");
    if (state.discoveries.some((item) => item.id === command.landmark))
      return save;
    state.random = randomNext(state.random);
    state.discoveries.push({ id: command.landmark, variant: state.random % 3 });
  } else {
    if (
      !Number.isSafeInteger(command.now) ||
      command.now < 0 ||
      command.now > MAX_TIME
    )
      throw new Error("Invalid time.");
    if (command.type === "rebase-clock") {
      if (command.now >= state.clock.creditedThrough) return save;
      state.clock = { creditedThrough: command.now, lastAwayMs: 0 };
    } else {
      if (command.now > state.clock.creditedThrough) {
        const elapsed = Math.min(
          command.now - state.clock.creditedThrough,
          MAX_AWAY_MS,
        );
        settleEconomy(state, elapsed);
        state.clock = { creditedThrough: command.now, lastAwayMs: elapsed };
      } else if (command.type === "resume") return save;
      if (command.type === "economy") applyEconomy(state, command.action);
      else if (command.type === "narrative")
        applyNarrative(state, command.action);
      else if (command.type !== "resume")
        throw new Error("Unknown village command.");
    }
  }
  if (save.revision >= 1_000_000_000)
    throw new Error("Save revision limit reached. Export your village.");
  state.recentCommands = [...state.recentCommands.slice(-127), command.id];
  return { ...save, revision: save.revision + 1, state };
}
