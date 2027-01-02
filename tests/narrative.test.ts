import { describe, it, expect } from "vitest";
import {
  newVillage,
  transition,
  type VillageSave,
} from "../src/client/village/model";
import {
  validateSave,
  serializeSave,
  parseSave,
} from "../src/client/village/codec";
import { STORY, QUESTS } from "../src/client/village/storyContent";
import { validateStory } from "../src/client/village/validateStory";
import {
  availableQuest,
  residentReaction,
  relationship,
  type NarrativeAction,
} from "../src/client/village/narrative";
import { sceneSprites } from "../src/client/village/view/scene";
let serial = 0;
const fresh = () => newVillage("Merewick", "story-test", "story-village", 1000);
const story = (save: VillageSave, action: NarrativeAction) =>
  transition(save, {
    id: `story-${++serial}`,
    type: "narrative",
    action,
    now: 1000,
  });
function roof() {
  return transition(fresh(), {
    id: "roof",
    type: "economy",
    action: { kind: "restore", building: "cottage" },
    now: 1000,
  });
}
function garden(branch = "shared") {
  let save = roof();
  save = story(save, { kind: "introduce", resident: "jun", option: branch });
  return transition(save, {
    id: "garden",
    type: "economy",
    action: { kind: "restore", building: "garden" },
    now: 1000,
  });
}
describe("authored narrative transitions", () => {
  it("keeps each introduction and need accessible independently of schedules or jobs", () => {
    let save = fresh();
    for (const resident of ["mara", "ivo", "nell"] as const) {
      save = story(save, { kind: "introduce", resident, option: "welcome" });
      expect(relationship(save.state, resident)).toBe("Introduced");
      expect(
        QUESTS.some(
          (q) => q.resident === resident && availableQuest(save.state, q),
        ),
      ).toBe(true);
    }
    expect(() =>
      story(save, { kind: "introduce", resident: "jun", option: "shared" }),
    ).toThrow("cottage");
    const initialReaction = residentReaction(save.state, "mara");
    save = transition(save, {
      id: "roof",
      type: "economy",
      action: { kind: "restore", building: "cottage" },
      now: 1000,
    });
    save.state.resources.wood = 10;
    save = transition(save, {
      id: "workshop",
      type: "economy",
      action: { kind: "restore", building: "workshop" },
      now: 1000,
    });
    expect(residentReaction(save.state, "mara")).not.toBe(initialReaction);
    expect(residentReaction(save.state, "ivo")).toContain("unsafe");
    save = story(save, { kind: "observe", observation: "letter" });
    expect(residentReaction(save.state, "nell")).toContain("Not a goodbye");
  });
  it.each(["shared", "quiet"])(
    "persists the %s branch and its later garden consequence",
    (branch) => {
      let save = garden(branch);
      const original = serializeSave(save);
      const reaction = residentReaction(save.state, "jun");
      expect(reaction).toContain(
        branch === "shared" ? "shared-harvest" : "seed-exchange",
      );
      save = parseSave(original);
      save = story(save, {
        kind: "introduce",
        resident: "jun",
        option: branch === "shared" ? "quiet" : "shared",
      });
      expect(save.state.narrative.choices["jun.garden"]).toBe(branch);
      expect(residentReaction(save.state, "jun")).toBe(reaction);
      save = story(save, { kind: "observe", observation: "keepsakes" });
      save = story(save, { kind: "complete", quest: "personal.jun.seeds" });
      expect(relationship(save.state, "jun")).toBe("Trusted");
      expect(validateSave(save)).toEqual(save);
      const sprites = sceneSprites(
        0,
        "current",
        true,
        save.state.economy.restored,
        false,
        save.state.narrative,
      );
      const unhelped = sceneSprites(
        0,
        "current",
        true,
        save.state.economy.restored,
        false,
        { ...save.state.narrative, completed: [] },
      );
      expect(sprites.length - unhelped.length).toBe(3);
    },
  );
  it("records goals and supplies once beyond the short command dedupe window, with overflow retained", () => {
    let save = story(roof(), { kind: "observe", observation: "letter" });
    expect(
      availableQuest(save.state, QUESTS.find((q) => q.id === "q1.tools")!),
    ).toBe(false);
    save.state.resources.wood = 60;
    const before = structuredClone(save);
    save = story(save, { kind: "complete", quest: "q1.roof" });
    expect(before.state.narrative.completed).toEqual([]);
    expect(save.state.economy.pending.wood).toBe(2);
    expect(save.state.resources.wood).toBe(60);
    expect(
      availableQuest(save.state, QUESTS.find((q) => q.id === "q1.tools")!),
    ).toBe(true);
    for (let i = 0; i < 140; i++)
      save = story(save, { kind: "observe", observation: "letter" });
    save = story(parseSave(serializeSave(save)), {
      kind: "complete",
      quest: "q1.roof",
    });
    expect(save.state.economy.pending.wood).toBe(2);
    expect(save.state.narrative.completed).toEqual(["q1.roof"]);
  });
  it("requires real objectives and charges Nell's craft once, never consumes a clue", () => {
    let save = story(roof(), {
      kind: "introduce",
      resident: "nell",
      option: "welcome",
    });
    expect(() =>
      story(save, { kind: "complete", quest: "personal.nell.lens" }),
    ).toThrow("listed steps");
    save = story(save, { kind: "observe", observation: "keepsakes" });
    save.state.resources.wood = 20;
    save = transition(save, {
      id: "workshop",
      type: "economy",
      action: { kind: "restore", building: "workshop" },
      now: 1000,
    });
    expect(() =>
      story(save, { kind: "complete", quest: "personal.nell.lens" }),
    ).toThrow("goods");
    save.state.resources.goods = 1;
    save = story(save, { kind: "complete", quest: "personal.nell.lens" });
    save = story(save, { kind: "complete", quest: "personal.nell.lens" });
    expect(save.state.resources.goods).toBe(0);
    expect(save.state.narrative.evidence).toEqual(["lens", "seeds"]);
    expect(relationship(save.state, "nell")).toBe("Trusted");
    expect(() =>
      story(save, { kind: "complete", quest: "personal.mara.tool" }),
    ).toThrow();
    expect(() =>
      story(save, { kind: "observe", observation: "secret-keeper-location" }),
    ).toThrow("Unknown");
  });
  it("migrates schema 3 without replaying quests, dropping assignments or erasing supplies", () => {
    const current = garden();
    current.state.economy.gardenAssigned = true;
    current.state.economy.gardenRemainder = 30000;
    current.state.economy.pending.wood = 5;
    const { narrative, ...state } = current.state;
    const migrated = validateSave({ ...current, schemaVersion: 3, state });
    expect(migrated.schemaVersion).toBe(4);
    expect(migrated.state.economy).toEqual(state.economy);
    expect(migrated.state.resources).toEqual(state.resources);
    expect(migrated.state.narrative).toEqual({
      introduced: [],
      evidence: [],
      completed: [],
      choices: {},
    });
    expect(() =>
      validateSave({
        ...migrated,
        state: {
          ...migrated.state,
          narrative: { ...narrative, choices: { "jun.garden": "unknown" } },
        },
      }),
    ).toThrow();
    expect(() =>
      validateSave({
        ...migrated,
        state: {
          ...migrated.state,
          narrative: { ...narrative, completed: ["q1.tools"] },
        },
      }),
    ).toThrow("prerequisites");
    expect(() =>
      validateSave({
        ...migrated,
        state: {
          ...migrated.state,
          narrative: { ...narrative, evidence: ["lens"] },
        },
      }),
    ).toThrow("prerequisites");
  });
});
describe("content graph validation", () => {
  it("keeps required progress independent of direct or indirect optional personal gates", () => {
    const direct = structuredClone(STORY);
    direct.quests
      .find((q) => q.id === "q1.crossing")!
      .requires.push("personal.nell.lens");
    expect(() => validateStory(direct)).toThrow(
      /q1.crossing: unreachable required quest/,
    );
    const indirect = structuredClone(STORY);
    indirect.observations
      .find((o) => o.id === "letter")!
      .requires.push({ kind: "quest", id: "personal.nell.lens" });
    expect(() => validateStory(indirect)).toThrow(
      /q1.roof: unreachable required quest/,
    );
  });
  it("accepts the authored cast, opening goals and both mutually exclusive welcomes", () =>
    expect(() => validateStory()).not.toThrow());
  it("rejects missing references and text with the owning content ID", () => {
    const broken = structuredClone(STORY);
    broken.quests[0].requires = ["q1.missing"];
    broken.text["roof.title"] = "";
    expect(() => validateStory(broken)).toThrow(
      /q1.roof: missing text key roof.title/,
    );
    expect(() => validateStory(broken)).toThrow(
      /q1.roof: unknown prerequisite q1.missing/,
    );
  });
  it("rejects cyclic prerequisites, even across optional content", () => {
    const broken = structuredClone(STORY);
    broken.quests[0].requires = ["q1.tools"];
    expect(() => validateStory(broken)).toThrow(/prerequisite cycle/);
  });
  it("rejects contradictory conditions and a required quest reachable on only one welcome", () => {
    const broken = structuredClone(STORY);
    broken.quests[0].objectives.push({
      text: "roof.build",
      condition: { kind: "choice", id: "jun.garden", value: "shared" },
    });
    expect(() => validateStory(broken)).toThrow(
      /q1.roof: unreachable required quest for jun.garden=quiet/,
    );
    broken.quests[0].objectives.push({
      text: "roof.build",
      condition: { kind: "choice", id: "jun.garden", value: "quiet" },
    });
    expect(() => validateStory(broken)).toThrow(
      /q1.roof: incompatible choices/,
    );
  });
  it("rejects required clues without a reachable source and unknown resource rewards", () => {
    const broken = structuredClone(STORY);
    broken.observations = [];
    expect(() => validateStory(broken)).toThrow(/unreachable required quest/);
    const invalid = structuredClone(STORY);
    invalid.quests[0].reward.wood = -1;
    expect(() => validateStory(invalid)).toThrow(
      /q1.roof: invalid resource quantity wood/,
    );
  });
  it("derives choices from reachable introductions and requires every authored branch", () => {
    const missing = structuredClone(STORY);
    missing.residents.find((r) => r.id === "jun")!.options.pop();
    expect(() => validateStory(missing)).toThrow(
      /jun.garden: missing authored response for quiet/,
    );
    const circular = structuredClone(STORY);
    circular.residents
      .find((r) => r.id === "jun")!
      .requires.push({ kind: "choice", id: "jun.garden", value: "shared" });
    expect(() => validateStory(circular)).toThrow(
      /q1.roots: unreachable required quest/,
    );
  });
  it("checks playable optional tasks for missing evidence sources", () => {
    const broken = structuredClone(STORY);
    broken.observations = broken.observations.filter(
      (o) => o.id !== "keepsakes",
    );
    expect(() => validateStory(broken)).toThrow(
      /personal.nell.lens: unreachable playable personal task/,
    );
    expect(() => validateStory(broken)).toThrow(
      /personal.jun.seeds: unreachable playable personal task/,
    );
  });
  it("keeps welcome choices on their owning resident and rejects a Jun response without its choice", () => {
    const broken = structuredClone(STORY);
    const quiet = broken.residents.find((r) => r.id === "jun")!.options.pop()!;
    broken.residents.find((r) => r.id === "mara")!.options.push(quiet);
    expect(() => validateStory(broken)).toThrow(
      /mara: choice jun.garden belongs to jun/,
    );
    const missing = structuredClone(STORY);
    delete missing.residents.find((r) => r.id === "jun")!.options[0].choice;
    expect(() => validateStory(missing)).toThrow(
      /jun: response shared must record jun.garden/,
    );
  });
});
