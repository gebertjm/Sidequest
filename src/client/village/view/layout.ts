import { iso } from "./camera";
export const BUILDINGS = [
  { id: "cottage", name: "The cottage", tile: [1, 1] },
  { id: "storehouse", name: "The storehouse", tile: [3, 0] },
  { id: "workshop", name: "The workshop", tile: [0, 2] },
  // Leave a clear lane at the junction instead of sealing it with the plot.
  { id: "garden", name: "The garden", tile: [2, 2.5] },
  { id: "mill", name: "The mill", tile: [4, 1] },
  { id: "bakery", name: "The bakery", tile: [3, 3] },
  { id: "landing", name: "The river landing", tile: [0, 4] },
  { id: "lantern-square", name: "The lantern square", tile: [4, 4] },
] as const;
export type BuildingId = (typeof BUILDINGS)[number]["id"];
export function buildingPosition(id: BuildingId) {
  const tile = BUILDINGS.find((b) => b.id === id)!.tile;
  return iso(tile[0], tile[1]);
}
