import { iso, inside, type Point } from "./camera";
export type Appearance = "damaged" | "repaired" | "flourishing";
export const BUILDINGS = [
  { id: "cottage", name: "The cottage", tile: [1, 1] },
  { id: "storehouse", name: "The storehouse", tile: [3, 0] },
  { id: "workshop", name: "The workshop", tile: [0, 2] },
  { id: "garden", name: "The garden", tile: [2, 2] },
  { id: "mill", name: "The mill", tile: [4, 1] },
  { id: "bakery", name: "The bakery", tile: [3, 3] },
  { id: "landing", name: "The river landing", tile: [0, 4] },
  { id: "lantern-square", name: "The lantern square", tile: [4, 4] },
] as const;
export type BuildingId = (typeof BUILDINGS)[number]["id"];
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
export function buildingPosition(id: BuildingId) {
  const tile = BUILDINGS.find((b) => b.id === id)!.tile;
  return iso(tile[0], tile[1]);
}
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
  appearance: Appearance,
  reduced: boolean,
): Sprite[] {
  const ground: Sprite[] = [],
    objects: Sprite[] = [];
  for (let x = -1; x <= 5; x++)
    for (let y = -1; y <= 5; y++) {
      const at = iso(x, y),
        water = x < 0 || x > 4 || y < 0 || y > 4;
      ground.push({
        key: water ? "water" : x === 2 || y === 2 ? "path" : "grass",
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
      key: `${building.id}.${appearance}`,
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
    const phase = reduced ? i * 0.8 : time / 7000 + i * 1.57;
    const at = iso(2 + Math.sin(phase) * 1.35, 2 + Math.cos(phase) * 1.35);
    const frame = reduced ? 0 : Math.floor(time / 160 + i) % 8;
    objects.push({
      key: `resident.${i}.${frame}`,
      ...at,
      scale: 0.62,
      depth: at.y + 1,
    });
  }
  objects.sort((a, b) => a.depth - b.depth);
  if (appearance !== "damaged")
    for (const id of ["cottage", "bakery", "lantern-square"] as const) {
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
