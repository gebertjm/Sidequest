import { iso, type Point } from "./camera";
import { BUILDINGS } from "./layout";

// Quarter-tile lanes around the art's ground-contact area, expanded for feet.
// Roofs may naturally occlude somebody behind a house; nobody enters its walls.
const STEP = 0.25,
  MIN = -0.25,
  MAX = 4.25;
export function walkable(point: Point) {
  if (point.x < MIN || point.x > MAX || point.y < MIN || point.y > MAX)
    return false;
  return !BUILDINGS.some((building) => {
    const [x, y] = building.tile;
    const back = building.id === "landing" ? 1.15 : 0.85;
    return (
      point.x >= x - back &&
      point.x <= x + 0.35 &&
      point.y >= y - back &&
      point.y <= y + 0.35
    );
  });
}
const cells: Point[] = [];
for (let x = MIN; x <= MAX; x += STEP)
  for (let y = MIN; y <= MAX; y += STEP)
    if (walkable({ x, y })) cells.push({ x, y });
const key = (p: Point) => `${p.x},${p.y}`;
const byKey = new Map(cells.map((point) => [key(point), point]));
function nearest(target: Point) {
  return cells.reduce((best, p) =>
    Math.hypot(p.x - target.x, p.y - target.y) <
    Math.hypot(best.x - target.x, best.y - target.y)
      ? p
      : best,
  );
}
function route(start: Point, end: Point): Point[] {
  const first = nearest(start),
    last = nearest(end),
    queue = [first],
    previous = new Map<string, Point | null>([[key(first), null]]);
  for (let index = 0; index < queue.length; index++) {
    const point = queue[index];
    if (key(point) === key(last)) {
      const result: Point[] = [];
      let cursor: Point | null = point;
      while (cursor) {
        result.push(cursor);
        cursor = previous.get(key(cursor)) ?? null;
      }
      return result.reverse();
    }
    for (const [dx, dy] of [
      [STEP, 0],
      [-STEP, 0],
      [0, STEP],
      [0, -STEP],
    ]) {
      const next = byKey.get(key({ x: point.x + dx, y: point.y + dy }));
      if (next && !previous.has(key(next))) {
        previous.set(key(next), point);
        queue.push(next);
      }
    }
  }
  // A changed district layout must fail a route test, never fall back through walls.
  return [first];
}
const forecourts = {
  cottage: { x: 1.5, y: 0.75 },
  workshop: { x: 0.75, y: 2.5 },
  garden: { x: 2.5, y: 1.5 },
  square: { x: 2.5, y: 3.75 },
  landing: { x: 0.5, y: 3.5 },
};
const trips = [
  [forecourts.workshop, forecourts.square],
  [forecourts.landing, forecourts.cottage],
  [forecourts.cottage, forecourts.square],
  [forecourts.garden, forecourts.landing],
];
export const WALK_ROUTES = trips.map(([from, to]) => {
  const outward = route(from, to);
  return [...outward, ...outward.slice(1, -1).reverse()];
});
export const STREET_TILES = new Set(
  WALK_ROUTES.flat().map((p) => `${Math.round(p.x)},${Math.round(p.y)}`),
);
const loops = WALK_ROUTES.map((points) => {
  const world = points.map((p) => iso(p.x, p.y)),
    distances = [0];
  for (let i = 0; i < world.length; i++) {
    const next = world[(i + 1) % world.length];
    distances.push(
      distances[i] + Math.hypot(next.x - world[i].x, next.y - world[i].y),
    );
  }
  return { world, distances, length: distances.at(-1)! };
});
export function residentPosition(
  time: number,
  resident: number,
  reduced: boolean,
): Point {
  const loop = loops[resident % loops.length];
  if (!loop.length) return loop.world[0];
  const distance =
    ((reduced ? 0 : Math.max(0, time) * 0.018) +
      loop.length * resident * 0.17) %
    loop.length;
  let segment = 0;
  while (
    segment < loop.world.length - 1 &&
    loop.distances[segment + 1] <= distance
  )
    segment++;
  const start = loop.world[segment],
    end = loop.world[(segment + 1) % loop.world.length];
  const fraction =
    (distance - loop.distances[segment]) /
    (loop.distances[segment + 1] - loop.distances[segment]);
  return {
    x: start.x + (end.x - start.x) * fraction,
    y: start.y + (end.y - start.y) * fraction,
  };
}
