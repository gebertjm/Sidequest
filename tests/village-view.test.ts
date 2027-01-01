import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { Camera, iso, inside } from "../src/client/village/view/camera";
import {
  BUILDINGS,
  buildingPosition,
  pickBuilding,
  sceneSprites,
} from "../src/client/village/view/scene";
import manifest from "../src/client/village/view/assets/atlas.json";

describe("village camera and selection", () => {
  it("roundtrips world coordinates through pan, resize and anchored zoom", () => {
    const camera = new Camera();
    camera.resize(390, 400);
    camera.pan(20, -30);
    const point = iso(2, 3),
      screen = camera.screen(point),
      anchor = { x: 200, y: 150 };
    expect(camera.world(screen).x).toBeCloseTo(point.x);
    expect(camera.world(screen).y).toBeCloseTo(point.y);
    const before = camera.world(anchor);
    camera.zoom(1.2, anchor);
    const after = camera.world(anchor);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    const relative = camera.scale / camera.fitScale;
    camera.resize(844, 320);
    expect(camera.scale / camera.fitScale).toBeCloseTo(relative);
  });
  it("bounds extreme zoom/pan and resets to a useful view", () => {
    const camera = new Camera();
    camera.resize(390, 400);
    camera.zoom(1e9);
    expect(camera.scale).toBeCloseTo(camera.fitScale * 3.5);
    camera.zoom(1e-12);
    expect(camera.scale).toBeCloseTo(camera.fitScale * 0.7);
    camera.pan(1e9, -1e9);
    expect(Math.abs(camera.center.x)).toBeLessThanOrEqual(352);
    expect(camera.center.y).toBeLessThanOrEqual(410);
    camera.reset();
    expect(camera.center).toEqual({ x: 0, y: 125 });
  });
  it("picks visible silhouettes rather than transparent bounding-box corners", () => {
    const cottage = buildingPosition("cottage");
    expect(pickBuilding({ x: cottage.x, y: cottage.y - 40 })).toBe("cottage");
    expect(pickBuilding({ x: -345, y: -140 })).toBeNull();
    expect(
      inside({ x: 0, y: 0 }, [
        [0, -10],
        [10, 0],
        [0, 10],
        [-10, 0],
      ]),
    ).toBe(true);
    expect(
      inside({ x: 9, y: 9 }, [
        [0, -10],
        [10, 0],
        [0, 10],
        [-10, 0],
      ]),
    ).toBe(false);
  });
});
describe("authored asset and scene contract", () => {
  it("has aligned restoration states and bounded, valid PNG atlas frames", () => {
    for (const building of BUILDINGS) {
      for (const appearance of ["damaged", "repaired", "flourishing"]) {
        const frame =
          manifest.frames[
            `${building.id}.${appearance}` as keyof typeof manifest.frames
          ];
        expect(frame.pivot).toEqual([128, 212]);
        expect(frame.rect[2]).toBe(256);
        expect(frame.rect[3]).toBe(256);
      }
    }
    for (const [name, size] of Object.entries(manifest.atlases)) {
      expect(Math.max(...size)).toBeLessThanOrEqual(2048);
      const png = readFileSync(`src/client/village/view/assets/${name}.png`);
      expect([...png.subarray(0, 8)]).toEqual([
        137, 80, 78, 71, 13, 10, 26, 10,
      ]);
      expect(png.readUInt32BE(16)).toBe(size[0]);
      expect(png.readUInt32BE(20)).toBe(size[1]);
      const source = readFileSync(`docs/tiny-village/art/source/${name}.svg`);
      expect(createHash("sha256").update(source).digest("hex")).toBe(
        manifest.sources[name as keyof typeof manifest.sources],
      );
    }
    for (const frame of Object.values(manifest.frames)) {
      const size =
        manifest.atlases[frame.atlas as keyof typeof manifest.atlases];
      expect(frame.rect[0] + frame.rect[2]).toBeLessThanOrEqual(size[0]);
      expect(frame.rect[1] + frame.rect[3]).toBeLessThanOrEqual(size[1]);
    }
    const bytes = Object.values(manifest.atlases).reduce(
      (sum, [w, h]) => sum + w * h * 4,
      0,
    );
    expect(bytes).toBe(8_912_896);
    expect(bytes).toBeLessThan(64 * 1024 * 1024);
  });
  it("keeps reduced motion deterministic and sorts objects by depth", () => {
    expect(sceneSprites(0, "flourishing", true)).toEqual(
      sceneSprites(1e6, "flourishing", true),
    );
    expect(sceneSprites(0, "flourishing", false)).not.toEqual(
      sceneSprites(1000, "flourishing", false),
    );
    const objects = sceneSprites(1000, "repaired", false).slice(49);
    expect(
      objects.every((item, i) => i === 0 || objects[i - 1].depth <= item.depth),
    ).toBe(true);
    expect(
      objects.filter((item) => item.key.startsWith("resident.")),
    ).toHaveLength(4);
    for (const sprite of sceneSprites(1000, "repaired", false))
      expect(manifest.frames).toHaveProperty(sprite.key);
  });
});
