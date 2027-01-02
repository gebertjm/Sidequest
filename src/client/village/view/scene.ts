import { iso, inside, type Point } from "./camera";
export type Appearance = "damaged" | "repaired" | "flourishing";
import { BUILDINGS, buildingPosition, type BuildingId } from "./layout";
export { BUILDINGS, buildingPosition, type BuildingId } from "./layout";
import { residentPosition, STREET_TILES } from "./walking";
import type { NarrativeState } from "../narrative";
export type Sprite = {
  key: string;
  x: number;
  y: number;
  scale: number;
  depth: number;
  opacity?: number;
};
const HIT = [
  [31, 118],
  [103, 18],
  [193, 70],
  [236, 142],
  [236, 216],
  [130, 240],
  [24, 195],
];
export function pickBuilding(point: Point): BuildingId | null {
  for (const building of [...BUILDINGS].sort(
    (a, b) => buildingPosition(b.id).y - buildingPosition(a.id).y,
  )) {
    const at = buildingPosition(building.id);
    const local = {
      x: (point.x - at.x) / 0.5 + 128,
      y: (point.y - at.y) / 0.5 + 212,
    };
    // Flat sites have a compact diamond; roofs use their silhouette, not a box.
    const polygon =
      building.id === "garden" || building.id === "landing"
        ? [
            [24, 164],
            [128, 101],
            [237, 165],
            [132, 233],
          ]
        : building.id === "lantern-square"
          ? [
              [25, 163],
              [112, 49],
              [144, 49],
              [227, 168],
              [130, 223],
            ]
          : HIT;
    if (inside(local, polygon)) return building.id;
  }
  return null;
}
export function sceneSprites(
  time: number,
  appearance: Appearance | "current",
  reduced: boolean,
  restored: readonly BuildingId[] = [],
  celebrated = false,
  narrative?: NarrativeState,
): Sprite[] {
  const ground: Sprite[] = [],
    objects: Sprite[] = [];
  for (let x = -1; x <= 5; x++)
    for (let y = -1; y <= 5; y++) {
      const at = iso(x, y),
        water = x < 0 || x > 4 || y < 0 || y > 4;
      ground.push({
        key: water ? "water" : STREET_TILES.has(`${x},${y}`) ? "path" : "grass",
        ...at,
        y: at.y + (water && !reduced ? Math.sin(time / 1400 + x + y) * 1.2 : 0),
        scale: 0.5,
        depth: at.y,
        opacity: water ? 0.7 : 1,
      });
    }
  for (const building of BUILDINGS) {
    const at = buildingPosition(building.id);
    objects.push({
      key: `${building.id}.${appearance === "current" ? (restored.includes(building.id) ? (celebrated ? "flourishing" : "repaired") : "damaged") : appearance}`,
      ...at,
      scale: 0.5,
      depth: at.y,
    });
  }
  for (let i = 0; i < 20; i++) {
    const at = iso(((i * 7) % 50) / 10 - 0.3, ((i * 13) % 49) / 10);
    const sway = reduced ? 0 : Math.sin(time / 1200 + i) * 1.3;
    objects.push({
      key: i % 5 === 0 ? "tree" : i % 3 === 0 ? "flowers" : "shrub",
      x: at.x + sway,
      y: at.y + 12,
      scale: i % 5 === 0 ? 0.38 : 0.28,
      depth: at.y + 12,
    });
  }
  for (let i = 0; i < 4; i++) {
    if (
      i === 3 &&
      appearance === "current" &&
      narrative &&
      !restored.includes("cottage")
    )
      continue;
    const at = residentPosition(time, i, reduced);
    const frame = reduced ? 0 : Math.floor(time / 160 + i) % 8;
    objects.push({
      key: `resident.${i}.${frame}`,
      ...at,
      scale: 0.62,
      depth: at.y + 1,
    });
  }
  if (
    appearance === "current" &&
    narrative?.completed.includes("personal.jun.seeds")
  ) {
    const at = buildingPosition("garden");
    for (const offset of [-18, 4, 24])
      objects.push({
        key: "flowers",
        x: at.x + offset,
        y: at.y + 5,
        scale: 0.24,
        depth: at.y + 5,
      });
  }
  if (
    appearance === "current" &&
    narrative?.completed.includes("personal.nell.lens")
  ) {
    const at = buildingPosition("cottage");
    objects.push({
      key: "glow",
      x: at.x - 26,
      y: at.y - 14,
      scale: 0.3,
      depth: at.y + 1,
      opacity: 0.8,
    });
  }
  objects.sort((a, b) => a.depth - b.depth);
  if (appearance !== "damaged")
    for (const id of ["cottage", "bakery", "lantern-square"] as const) {
      if (appearance === "current" && !restored.includes(id)) continue;
      const at = buildingPosition(id);
      objects.push({
        key: "glow",
        x: at.x + 8,
        y: at.y - 20,
        scale: 0.6,
        depth: 1000,
        opacity: reduced ? 0.5 : 0.45 + Math.sin(time / 1500) * 0.05,
      });
    }
  return [...ground.sort((a, b) => a.depth - b.depth), ...objects];
}
