import { describe, it, expect } from "vitest";
import {
  newVillage,
  transition,
  type VillageSave,
} from "../src/client/village/model";
import { PROJECTS, type EconomyAction } from "../src/client/village/economy";
import { validateSave } from "../src/client/village/codec";
let sequence = 0;
const fresh = () => newVillage("Merewick", "economy", "village", 0);
function act(
  save: VillageSave,
  action: EconomyAction,
  now = save.state.clock.creditedThrough,
) {
  return transition(save, {
    id: `action-${++sequence}`,
    type: "economy",
    action,
    now,
  });
}
function resumed(save: VillageSave, now: number) {
  return transition(save, { id: `resume-${++sequence}`, type: "resume", now });
}
function funded() {
  const save = fresh();
  save.state.resources = { wood: 60, stone: 60, food: 3, goods: 10 };
  return save;
}
function garden() {
  let save = funded();
  for (const building of ["cottage", "workshop", "garden"] as const)
    save = act(save, { kind: "restore", building });
  return save;
}
describe("construction economy", () => {
  it("preserves legacy stock above capacity as pending and rejects over-capacity schema 3 imports", () => {
    const { economy, narrative, ...state } = fresh().state;
    const legacy = {
      ...fresh(),
      schemaVersion: 2,
      state: {
        ...state,
        resources: { wood: 100, stone: 70, food: 80, goods: 61 },
      },
    };
    const migrated = validateSave(legacy);
    expect(migrated.state.resources).toEqual({
      wood: 60,
      stone: 60,
      food: 60,
      goods: 60,
    });
    expect(migrated.state.economy.pending).toEqual({
      wood: 40,
      stone: 10,
      food: 20,
      goods: 1,
    });
    expect(validateSave(migrated)).toEqual(migrated);
    expect(() =>
      validateSave({
        ...fresh(),
        state: {
          ...fresh().state,
          resources: { ...fresh().state.resources, wood: 100 },
        },
      }),
    ).toThrow(/capacity/);
  });
  it("checks prerequisites, spends once and survives a duplicate command", () => {
    const save = fresh(),
      command = {
        id: "restore-once",
        type: "economy",
        action: { kind: "restore", building: "cottage" },
        now: 0,
      } as const;
    expect(() => act(save, { kind: "restore", building: "mill" })).toThrow(
      /First restore/,
    );
    const restored = transition(save, command);
    expect(restored.state.resources).toEqual({
      wood: 2,
      stone: 2,
      food: 3,
      goods: 0,
    });
    expect(transition(restored, command)).toBe(restored);
    expect(
      act(restored, { kind: "restore", building: "cottage" }).state.resources,
    ).toEqual(restored.state.resources);
    expect(save.state.economy.restored).toEqual([]);
  });
  it("restores every building in 23 renewable gather actions with no elapsed time", () => {
    let save = fresh();
    for (let i = 0; i < 14; i++)
      save = act(save, { kind: "gather", resource: "wood" });
    for (let i = 0; i < 9; i++)
      save = act(save, { kind: "gather", resource: "stone" });
    for (const project of PROJECTS) {
      if (project.id === "garden")
        for (let i = 0; i < 5; i++) save = act(save, { kind: "craft" });
      save = act(save, { kind: "restore", building: project.id });
    }
    expect(save.state.resources).toEqual({
      wood: 0,
      stone: 1,
      food: 3,
      goods: 0,
    });
    expect(save.state.economy.restored).toHaveLength(8);
    save = act(save, { kind: "celebrate" });
    expect(save.state.economy.celebrated).toBe(true);
    expect(save.state.clock.creditedThrough).toBe(0);
  });
  it("retains overflow, claims only available room and never duplicates pending rewards", () => {
    let save = fresh();
    save.state.resources.wood = 59;
    save = act(save, { kind: "gather", resource: "wood" });
    expect(save.state.resources.wood).toBe(60);
    expect(save.state.economy.pending.wood).toBe(1);
    save = act(save, { kind: "claim" });
    expect(save.state.economy.pending.wood).toBe(1);
    save = act(save, { kind: "restore", building: "cottage" });
    save = act(save, { kind: "claim" });
    expect(save.state.resources.wood).toBe(57);
    expect(save.state.economy.pending.wood).toBe(0);
    expect(act(save, { kind: "claim" }).state.resources.wood).toBe(57);
  });
  it("preserves fractional work and settles old assignments before pausing", () => {
    let save = act(garden(), {
      kind: "assign",
      workplace: "garden",
      assigned: true,
    });
    save = resumed(save, 30000);
    expect(save.state.resources.food).toBe(3);
    save = act(
      save,
      { kind: "assign", workplace: "garden", assigned: false },
      45000,
    );
    save = resumed(save, 120000);
    expect(save.state.resources.food).toBe(3);
    save = act(save, { kind: "assign", workplace: "garden", assigned: true });
    save = resumed(save, 135000);
    expect(save.state.resources.food).toBe(4);
  });
  it("uses the prior mill rate until the upgrade and keeps fractional earned food", () => {
    let save = act(garden(), {
      kind: "assign",
      workplace: "garden",
      assigned: true,
    });
    save = act(save, { kind: "restore", building: "mill" }, 30000);
    expect(save.state.resources.food).toBe(3);
    save = resumed(save, 45000);
    expect(save.state.resources.food).toBe(4);
    save = act(save, { kind: "tend" });
    expect(save.state.resources.food).toBe(6);
  });
  it("reserves queued inputs, caps production, cancels unused inputs and rejects repeated credits", () => {
    let save = garden();
    const before = { ...save.state.resources };
    save = act(save, { kind: "queue" });
    save = act(save, { kind: "queue" });
    expect(save.state.resources.wood).toBe(before.wood - 4);
    save = act(save, { kind: "assign", workplace: "workshop", assigned: true });
    save = resumed(save, 30000);
    save = resumed(save, 60000);
    expect(save.state.economy.queue).toBe(1);
    expect(save.state.resources.goods).toBe(before.goods + 1);
    expect(resumed(save, 60000)).toBe(save);
    save = act(save, { kind: "cancel-queue" });
    expect(save.state.resources.wood).toBe(before.wood - 2);
    expect(save.state.economy.queue).toBe(0);
  });
  it("caps catch-up at eight hours and discards capacity-blocked time", () => {
    let save = act(garden(), {
      kind: "assign",
      workplace: "garden",
      assigned: true,
    });
    save = resumed(save, 1000 * 60 * 60 * 24);
    expect(save.state.resources.food).toBe(60);
    expect(save.state.clock.lastAwayMs).toBe(8 * 60 * 60 * 1000);
    expect(resumed(save, 1000)).toBe(save);
    expect(resumed(save, save.state.clock.creditedThrough)).toBe(save);
    save = act(save, { kind: "restore", building: "storehouse" });
    expect(resumed(save, save.state.clock.creditedThrough)).toBe(save);
    expect(save.state.resources.food).toBe(60);
    save = resumed(save, save.state.clock.creditedThrough + 60000);
    expect(save.state.resources.food).toBe(61);
  });
  it("migrates schema 2 without losing discoveries/supplies and rejects malformed schema 3 economy", () => {
    const { economy, narrative, ...legacyState } = garden().state;
    const legacy = { ...garden(), schemaVersion: 2, state: legacyState };
    const migrated = validateSave(legacy);
    expect(migrated.state.resources).toEqual(legacy.state.resources);
    expect(migrated.state.economy.restored).toEqual([]);
    expect(() =>
      validateSave({
        ...migrated,
        state: {
          ...migrated.state,
          economy: { ...migrated.state.economy, restored: ["mill"] },
        },
      }),
    ).toThrow();
    expect(() =>
      validateSave({
        ...migrated,
        state: {
          ...migrated.state,
          economy: { ...migrated.state.economy, queue: 20 },
        },
      }),
    ).toThrow();
  });
  it("prepares bakery provisions once without requiring future expedition systems", () => {
    let save = act(garden(), { kind: "restore", building: "bakery" });
    save = act(save, { kind: "prepare" });
    const resources = { ...save.state.resources };
    expect(save.state.economy.prepared).toBe(true);
    expect(act(save, { kind: "prepare" }).state.resources).toEqual(resources);
  });
});
