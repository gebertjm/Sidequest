import {
  grantResources,
  RESOURCE_KEYS,
  type EconomyState,
  type Resources,
} from "./economy.ts";
import {
  RESIDENTS,
  QUESTS,
  OBSERVATIONS,
  tr,
  type Condition,
  type ResidentId,
  type EvidenceId,
  type ChoiceId,
  type Quest,
} from "./storyContent.ts";
export type NarrativeState = {
  introduced: ResidentId[];
  evidence: EvidenceId[];
  choices: Partial<Record<ChoiceId, string>>;
  completed: string[];
};
export const emptyNarrative = (): NarrativeState => ({
  introduced: [],
  evidence: [],
  choices: {},
  completed: [],
});
export type StoryState = {
  narrative: NarrativeState;
  economy: EconomyState;
  resources: Resources;
};
export type NarrativeAction =
  | { kind: "introduce"; resident: ResidentId; option: string }
  | { kind: "observe"; observation: string }
  | { kind: "complete"; quest: string };
export function meets(state: StoryState, c: Condition): boolean {
  const n = state.narrative;
  switch (c.kind) {
    case "building":
      return state.economy.restored.some((id) => id === c.id);
    case "introduced":
      return n.introduced.some((id) => id === c.id);
    case "evidence":
      return n.evidence.some((id) => id === c.id);
    case "quest":
      return n.completed.includes(c.id);
    case "choice":
      return n.choices[c.id as ChoiceId] === c.value;
    default:
      return false;
  }
}
export function availableQuest(state: StoryState, q: Quest) {
  return (
    q.requires.every((id) => state.narrative.completed.includes(id)) &&
    (!q.resident ||
      q.required ||
      state.narrative.introduced.includes(q.resident))
  );
}
export function completionReason(state: StoryState, q: Quest) {
  if (state.narrative.completed.includes(q.id)) return "Already recorded.";
  if (!availableQuest(state, q))
    return "Follow the current journal goals first.";
  if (q.deferred)
    return "This personal task continues with the expedition phase.";
  if (!q.objectives.every((o) => meets(state, o.condition)))
    return "Complete the listed steps first.";
  const missing = RESOURCE_KEYS.filter(
    (key) => state.resources[key] < (q.cost?.[key] ?? 0),
  );
  if (missing.length)
    return `Need ${missing.map((key) => `${(q.cost?.[key] ?? 0) - state.resources[key]} more ${key}`).join(", ")}. Gathering and handcrafting remain available.`;
  return "";
}
export function applyNarrative(state: StoryState, action: NarrativeAction) {
  const n = state.narrative;
  switch (action.kind) {
    case "introduce": {
      const resident = RESIDENTS.find((r) => r.id === action.resident);
      if (!resident) throw new Error("Unknown resident.");
      const option = resident.options.find((o) => o.id === action.option);
      if (!option) throw new Error("Unknown conversation choice.");
      if (n.introduced.includes(resident.id)) return;
      if (!resident.requires.every((c) => meets(state, c)))
        throw new Error("Repair the cottage to welcome Jun.");
      if (option.choice) n.choices[option.choice.id] = option.choice.value;
      n.introduced.push(resident.id);
      return;
    }
    case "observe": {
      const observation = OBSERVATIONS.find((o) => o.id === action.observation);
      if (!observation) throw new Error("Unknown observation.");
      if (!observation.requires.every((c) => meets(state, c)))
        throw new Error("Restore the cottage before exploring it.");
      for (const id of observation.grants)
        if (!n.evidence.includes(id)) n.evidence.push(id);
      return;
    }
    case "complete": {
      const q = QUESTS.find((q) => q.id === action.quest);
      if (!q) throw new Error("Unknown journal goal.");
      if (n.completed.includes(q.id)) return;
      const reason = completionReason(state, q);
      if (reason) throw new Error(reason);
      for (const key of RESOURCE_KEYS)
        state.resources[key] -= q.cost?.[key] ?? 0;
      grantResources(state, q.reward);
      n.completed.push(q.id);
      return;
    }
    default:
      throw new Error("Unknown story action.");
  }
}
export function relationship(state: StoryState, id: ResidentId) {
  if (
    state.narrative.completed.includes(
      `personal.${id}.${{ mara: "tool", ivo: "boat", nell: "lens", jun: "seeds" }[id]}`,
    )
  )
    return "Trusted";
  return state.narrative.introduced.includes(id)
    ? "Introduced"
    : "Not yet introduced";
}
export function residentReaction(state: StoryState, id: ResidentId) {
  const n = state.narrative,
    has = (b: string) => state.economy.restored.some((id) => id === b);
  if (id === "mara")
    return n.completed.includes("personal.mara.tool")
      ? tr("mara.payoff")
      : has("workshop")
        ? "Mara runs her thumb over the repaired bench. ‘A good place to begin again. The roofs haven't been forgotten.’"
        : "Mara is sorting sound beams from rotten ones. ‘Homes first. There's no point in a bright tower over empty houses.’";
  if (id === "ivo")
    return n.completed.includes("personal.ivo.boat")
      ? tr("ivo.payoff")
      : has("landing")
        ? "Ivo has checked every rope on the repaired landing. He offers to share his river notes, even while the expedition routes are being prepared."
        : "Ivo is coiling the ropes that can still be saved. He points out the landing's unsafe boards without asking you to cross them.";
  if (id === "nell")
    return n.completed.includes("personal.nell.lens")
      ? tr("nell.payoff")
      : n.evidence.includes("letter")
        ? "Nell copies the river-post date. ‘An invitation to a future here. Not a goodbye. Let's keep the questions open.’"
        : "Nell is sketching the cottage window. She wants to read the delayed letter, not guess what happened to its sender.";
  if (!has("cottage"))
    return "A repaired cottage roof will tell travelers there is room to stay.";
  const welcome = n.choices["jun.garden"];
  if (has("garden") && welcome === "shared")
    return "A shared-harvest sign stands beside the bed. Jun is planning a meal with you, not waiting for orders.";
  if (has("garden") && welcome === "quiet")
    return "A seed-exchange shelf stands beside the quiet bed. Jun leaves a packet for the next arrival, just as you agreed.";
  return "Jun is waiting by the towpath with a planting tray. Their welcome is always available, whatever the hour or work assignment.";
}
export function residentRoutine(state: StoryState, id: ResidentId) {
  if (id === "mara")
    return state.economy.workshopAssigned
      ? "Working at the workshop; still available to talk."
      : "Checking beams along the village lane.";
  if (id === "ivo") return "Walking the river lane and checking the ropes.";
  if (id === "nell") return "Taking notes near the cottage window.";
  return state.economy.gardenAssigned
    ? "Tending the garden; still available to talk."
    : "Looking over the planting beds.";
}
