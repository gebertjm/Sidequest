import { expect, it } from "vitest";
import { inside, iso, type Point } from "../src/client/village/view/camera";
import {
  BUILDINGS,
  buildingPosition,
  sceneSprites,
} from "../src/client/village/view/scene";
import {
  WALK_ROUTES,
  walkable,
  residentPosition,
} from "../src/client/village/view/walking";

// Ground-contact polygons from the artwork, rather than the navigation mask.
// This independently checks that visible feet don't enter buildings/plots.
const house = [
  [48, 179],
  [130, 221],
  [210, 181],
  [128, 140],
];
const plot = [
  [23, 171],
  [124, 121],
  [233, 173],
  [131, 225],
];
const dock = [
  [32, 137],
  [126, 90],
  [229, 144],
  [133, 195],
];
function contactPolygon(building: (typeof BUILDINGS)[number]) {
  const at = buildingPosition(building.id);
  const shape =
    building.id === "garden" || building.id === "lantern-square"
      ? plot
      : building.id === "landing"
        ? dock
        : house;
  return shape.map(([x, y]) => ({
    x: at.x + (x - 128) * 0.5,
    y: at.y + (y - 212 - (building.id === "mill" ? 13 : 0)) * 0.5,
  }));
}
function pointSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}
function segmentDistance(a: Point, b: Point, c: Point, d: Point) {
  const rx = b.x - a.x,
    ry = b.y - a.y,
    sx = d.x - c.x,
    sy = d.y - c.y,
    denominator = rx * sy - ry * sx;
  if (denominator) {
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / denominator,
      u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / denominator;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  return Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
}
it("keeps the entire walking segments clear of building edges by at least a resident foot radius", () => {
  for (const route of WALK_ROUTES)
    for (let i = 0; i < route.length; i++) {
      const a = iso(route[i].x, route[i].y),
        next = route[(i + 1) % route.length],
        b = iso(next.x, next.y);
      for (const building of BUILDINGS) {
        const polygon = contactPolygon(building);
        for (let edge = 0; edge < polygon.length; edge++)
          expect(
            segmentDistance(
              a,
              b,
              polygon[edge],
              polygon[(edge + 1) % polygon.length],
            ),
            `Foot clearance beside ${building.id}`,
          ).toBeGreaterThanOrEqual(7.5);
      }
    }
});
it("keeps residents outside actual building and plot footprints for a full walking cycle", () => {
  for (let time = 0; time <= 180_000; time += 100) {
    const residents = sceneSprites(time, "repaired", false).filter((s) =>
      s.key.startsWith("resident."),
    );
    for (const resident of residents)
      for (const building of BUILDINGS) {
        const at = buildingPosition(building.id);
        const shape =
          building.id === "garden" || building.id === "lantern-square"
            ? plot
            : building.id === "landing"
              ? dock
              : house;
        const polygon = shape.map(([x, y]) => [
          at.x + (x - 128) * 0.5,
          at.y + (y - 212 - (building.id === "mill" ? 13 : 0)) * 0.5,
        ]);
        expect(
          inside(resident, polygon),
          `${resident.key} enters ${building.id} at ${time}ms`,
        ).toBe(false);
      }
  }
});
it("connects all four trips with contiguous, walkable routes instead of stationary fallbacks", () => {
  expect(WALK_ROUTES).toHaveLength(4);
  for (const route of WALK_ROUTES) {
    expect(route.length).toBeGreaterThan(2);
    route.forEach((point, index) => {
      expect(walkable(point)).toBe(true);
      const next = route[(index + 1) % route.length];
      expect(
        Math.abs(point.x - next.x) + Math.abs(point.y - next.y),
      ).toBeCloseTo(0.25);
    });
  }
  for (let i = 0; i < 4; i++) {
    expect(residentPosition(2000, i, false)).not.toEqual(
      residentPosition(0, i, false),
    );
    expect(residentPosition(2000, i, true)).toEqual(
      residentPosition(0, i, true),
    );
  }
});
