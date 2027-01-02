import type { BuildingId } from "./view/layout";
export type Resources = {
  wood: number;
  stone: number;
  food: number;
  goods: number;
};
export type EconomyState = {
  restored: BuildingId[];
  celebrated: boolean;
  gardenAssigned: boolean;
  workshopAssigned: boolean;
  queue: number;
  gardenRemainder: number;
  workshopRemainder: number;
  prepared: boolean;
  pending: Resources;
};
export type EconomyAction =
  | { kind: "restore"; building: BuildingId }
  | { kind: "gather"; resource: "wood" | "stone" | "food" }
  | { kind: "assign"; workplace: "garden" | "workshop"; assigned: boolean }
  | {
      kind:
        | "craft"
        | "tend"
        | "queue"
        | "cancel-queue"
        | "prepare"
        | "claim"
        | "celebrate";
    };
export const PROJECTS: {
  id: BuildingId;
  name: string;
  cost: Partial<Resources>;
  requires: BuildingId[];
  benefit: string;
}[] = [
  {
    id: "cottage",
    name: "Cottage",
    cost: { wood: 4, stone: 2 },
    requires: [],
    benefit: "A warm home and the first workshop projects.",
  },
  {
    id: "workshop",
    name: "Workshop",
    cost: { wood: 3, stone: 2 },
    requires: ["cottage"],
    benefit: "Craft goods now or assign Mara to a work queue.",
  },
  {
    id: "garden",
    name: "Garden",
    cost: { wood: 2 },
    requires: ["cottage"],
    benefit: "Tend for food or assign Jun to grow provisions.",
  },
  {
    id: "storehouse",
    name: "Storehouse",
    cost: { wood: 2, stone: 2 },
    requires: ["cottage"],
    benefit: "Raise each resource capacity from 60 to 100.",
  },
  {
    id: "mill",
    name: "Mill",
    cost: { wood: 4, stone: 3, goods: 1 },
    requires: ["workshop", "garden"],
    benefit: "Double garden harvests and production.",
  },
  {
    id: "bakery",
    name: "Bakery",
    cost: { wood: 3, stone: 2, goods: 1 },
    requires: ["workshop", "garden"],
    benefit: "Prepare provisions for a future expedition.",
  },
  {
    id: "landing",
    name: "River landing",
    cost: { wood: 4, stone: 3, goods: 1 },
    requires: ["workshop", "garden"],
    benefit: "Reconnect the village with its river.",
  },
  {
    id: "lantern-square",
    name: "Lantern square",
    cost: { wood: 2, stone: 2, goods: 2 },
    requires: ["landing"],
    benefit: "A shared gathering place and community celebration.",
  },
];
export const RESOURCE_KEYS = ["wood", "stone", "food", "goods"] as const;
export function emptyEconomy(): EconomyState {
  return {
    restored: [],
    celebrated: false,
    gardenAssigned: false,
    workshopAssigned: false,
    queue: 0,
    gardenRemainder: 0,
    workshopRemainder: 0,
    prepared: false,
    pending: { wood: 0, stone: 0, food: 0, goods: 0 },
  };
}
type State = { resources: Resources; economy: EconomyState };
export const capacity = (state: State) =>
  state.economy.restored.includes("storehouse") ? 100 : 60;
export const tier = (state: State) =>
  state.economy.restored.includes("lantern-square")
    ? "Community"
    : state.economy.restored.includes("cottage")
      ? "Shelter"
      : "Arrival";
function has(state: State, id: BuildingId) {
  return state.economy.restored.includes(id);
}
function requireBuilding(state: State, id: BuildingId) {
  if (!has(state, id))
    throw new Error(
      `Restore the ${PROJECTS.find((p) => p.id === id)!.name.toLowerCase()} first.`,
    );
}
export function restoreReason(state: State, id: BuildingId) {
  const project = PROJECTS.find((p) => p.id === id);
  if (!project) return "Unknown building lot.";
  if (has(state, id)) return "Already restored.";
  const missing = project.requires.filter((id) => !has(state, id));
  if (missing.length)
    return `First restore: ${missing.map((id) => PROJECTS.find((p) => p.id === id)!.name).join(", ")}.`;
  const needs = RESOURCE_KEYS.filter(
    (key) => state.resources[key] < (project.cost[key] ?? 0),
  );
  return needs.length
    ? `Need ${needs.map((key) => `${(project.cost[key] ?? 0) - state.resources[key]} more ${key}`).join(", ")}.`
    : "";
}
function spend(state: State, cost: Partial<Resources>) {
  if (RESOURCE_KEYS.some((key) => state.resources[key] < (cost[key] ?? 0)))
    throw new Error(
      "Not enough supplies. Gathering and foraging are always available.",
    );
  for (const key of RESOURCE_KEYS) state.resources[key] -= cost[key] ?? 0;
}
function grant(
  state: State,
  key: (typeof RESOURCE_KEYS)[number],
  amount: number,
) {
  const taken = Math.min(
    amount,
    Math.max(0, capacity(state) - state.resources[key]),
  );
  if (state.economy.pending[key] + amount - taken > 10000)
    throw new Error("Claim stored rewards before gathering more.");
  state.resources[key] += taken;
  state.economy.pending[key] += amount - taken;
}
// Shared by one-time authored quest rewards; callers mutate only a candidate.
export function grantResources(state: State, reward: Partial<Resources>) {
  for (const key of RESOURCE_KEYS) grant(state, key, reward[key] ?? 0);
}
// O(1) catch-up; residues are earned work, never an unbounded bank of blocked time.
export function settleEconomy(state: State, elapsed: number) {
  const e = state.economy,
    cap = capacity(state);
  if (e.gardenAssigned) {
    const total = e.gardenRemainder + elapsed * (has(state, "mill") ? 2 : 1),
      room = Math.max(0, cap - state.resources.food);
    const produced = Math.min(Math.floor(total / 60000), room);
    state.resources.food += produced;
    e.gardenRemainder = state.resources.food < cap ? total % 60000 : 0;
  }
  if (e.workshopAssigned && e.queue) {
    const total = e.workshopRemainder + elapsed,
      room = Math.max(0, cap - state.resources.goods);
    const produced = Math.min(Math.floor(total / 60000), e.queue, room);
    state.resources.goods += produced;
    e.queue -= produced;
    e.workshopRemainder =
      e.queue && state.resources.goods < cap ? total % 60000 : 0;
  }
}
export function applyEconomy(state: State, action: EconomyAction) {
  const e = state.economy;
  switch (action.kind) {
    case "restore": {
      if (has(state, action.building)) return;
      const reason = restoreReason(state, action.building);
      if (reason) throw new Error(reason);
      spend(state, PROJECTS.find((p) => p.id === action.building)!.cost);
      e.restored.push(action.building);
      return;
    }
    case "gather":
      if (!["wood", "stone", "food"].includes(action.resource))
        throw new Error("Unknown resource.");
      grant(state, action.resource, action.resource === "food" ? 1 : 2);
      return;
    case "craft":
      requireBuilding(state, "workshop");
      spend(state, { wood: 2, stone: 1 });
      grant(state, "goods", 1);
      return;
    case "tend":
      requireBuilding(state, "garden");
      grant(state, "food", has(state, "mill") ? 2 : 1);
      return;
    case "queue":
      requireBuilding(state, "workshop");
      if (e.queue >= 10) throw new Error("The queue holds at most 10 goods.");
      spend(state, { wood: 2, stone: 1 });
      e.queue++;
      return;
    case "cancel-queue": {
      const count = e.queue;
      e.queue = 0;
      e.workshopRemainder = 0;
      grant(state, "wood", count * 2);
      grant(state, "stone", count);
      return;
    }
    case "assign": {
      if (typeof action.assigned !== "boolean")
        throw new Error("Invalid worker assignment.");
      if (action.workplace !== "garden" && action.workplace !== "workshop")
        throw new Error("Unknown workplace.");
      requireBuilding(state, action.workplace);
      if (action.workplace === "garden") e.gardenAssigned = action.assigned;
      else e.workshopAssigned = action.assigned;
      return;
    }
    case "prepare":
      requireBuilding(state, "bakery");
      if (e.prepared) return;
      spend(state, { food: 2, wood: 1 });
      e.prepared = true;
      return;
    case "claim":
      for (const key of RESOURCE_KEYS) {
        const amount = Math.min(
          e.pending[key],
          Math.max(0, capacity(state) - state.resources[key]),
        );
        state.resources[key] += amount;
        e.pending[key] -= amount;
      }
      return;
    case "celebrate":
      requireBuilding(state, "lantern-square");
      e.celebrated = true;
      return;
    default:
      throw new Error("Unknown village action.");
  }
}
