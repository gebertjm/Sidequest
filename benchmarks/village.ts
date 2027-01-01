// Isolated authoring benchmark. Not imported by the app or production build.
import {
  Application,
  Container,
  Graphics,
  Rectangle,
  Sprite,
  Texture,
} from "pixi.js";
import { VillageRenderer } from "../src/client/village/view/renderer";
import { Camera } from "../src/client/village/view/camera";
import {
  ATLAS_SIZES,
  FRAMES,
  loadAtlases,
} from "../src/client/village/view/assets";
import {
  BUILDINGS,
  buildingPosition,
  sceneSprites,
  type BuildingId,
} from "../src/client/village/view/scene";

async function pixiRenderer(canvas: HTMLCanvasElement) {
  const images = await loadAtlases(new AbortController().signal);
  const app = new Application();
  await app.init({
    canvas,
    width: canvas.clientWidth,
    height: canvas.clientHeight,
    resolution: 1.5,
    autoDensity: true,
    antialias: false,
    autoStart: false,
    sharedTicker: false,
    preference: "webgl",
    background: 0x294b55,
  });
  app.ticker.stop();
  const bases = Object.fromEntries(
    Object.entries(images).map(([key, image]) => [key, Texture.from(image)]),
  );
  const textures = Object.fromEntries(
    Object.entries(FRAMES).map(([key, frame]) => [
      key,
      new Texture({
        source: bases[frame.atlas].source,
        frame: new Rectangle(
          ...(frame.rect as [number, number, number, number]),
        ),
      }),
    ]),
  );
  const world = new Container(),
    selection = new Graphics();
  app.stage.addChild(world);
  world.addChild(selection);
  const pool: Sprite[] = [];
  const camera = new Camera();
  camera.resize(canvas.clientWidth, canvas.clientHeight);
  let selected: BuildingId | null = null,
    frames = 0,
    lastPaint = 0,
    visible = 0,
    total = 0;
  let intervals: number[] = [],
    costs: number[] = [];
  return {
    camera,
    update(value: { selected: BuildingId | null }) {
      selected = value.selected;
    },
    resetMetrics() {
      frames = 0;
      lastPaint = 0;
      intervals = [];
      costs = [];
    },
    paint(time: number) {
      const start = performance.now(),
        sprites = sceneSprites(time, "repaired", false);
      world.position.set(
        camera.width / 2 - camera.center.x * camera.scale,
        camera.height / 2 - camera.center.y * camera.scale,
      );
      world.scale.set(camera.scale);
      visible = 0;
      total = sprites.length;
      for (let i = 0; i < sprites.length; i++) {
        const item = sprites[i],
          frame = FRAMES[item.key];
        if (!pool[i]) {
          pool[i] = new Sprite();
          world.addChild(pool[i]);
        }
        const sprite = pool[i];
        sprite.texture = textures[item.key];
        sprite.anchor.set(
          frame.pivot[0] / frame.rect[2],
          frame.pivot[1] / frame.rect[3],
        );
        sprite.position.set(item.x, item.y);
        sprite.scale.set(item.scale);
        sprite.alpha = item.opacity ?? 1;
        const at = camera.screen({
          x: item.x - frame.pivot[0] * item.scale,
          y: item.y - frame.pivot[1] * item.scale,
        });
        sprite.visible =
          at.x + frame.rect[2] * item.scale * camera.scale >= 0 &&
          at.y + frame.rect[3] * item.scale * camera.scale >= 0 &&
          at.x <= camera.width &&
          at.y <= camera.height;
        if (sprite.visible) visible++;
      }
      for (let i = sprites.length; i < pool.length; i++)
        pool[i].visible = false;
      selection.clear();
      if (selected) {
        const at = buildingPosition(selected),
          points = [
            [0, -30],
            [57, 0],
            [0, 29],
            [-57, 0],
          ].flatMap(([x, y]) => {
            return [at.x + x, at.y + y];
          });
        selection
          .poly(points)
          .stroke({ width: 3 / camera.scale, color: 0xfff2bb });
      }
      world.setChildIndex(selection, 49);
      app.render();
      frames++;
      if (lastPaint) intervals.push(time - lastPaint);
      lastPaint = time;
      costs.push(performance.now() - start);
    },
    stats() {
      return {
        frames,
        visible,
        total,
        intervals,
        costs,
        textureBytes: Object.values(ATLAS_SIZES).reduce(
          (sum, [w, h]) => sum + w * h * 4,
          0,
        ),
        backingBytes: canvas.width * canvas.height * 4,
      };
    },
    dispose() {
      app.destroy(false, { children: true });
      for (const texture of Object.values(textures)) texture.destroy(false);
      for (const base of Object.values(bases)) base.destroy(true);
      for (const image of Object.values(images)) image.close();
    },
  };
}
declare global {
  interface Window {
    runVillageBenchmark: (
      kind: string,
      duration: number,
      warmup: number,
    ) => Promise<unknown>;
  }
}
window.runVillageBenchmark = async (kind, duration, warmup) => {
  const canvas = document.querySelector("canvas")!;
  const renderer =
    kind === "canvas"
      ? new VillageRenderer(canvas, {
          appearance: "repaired",
          reduced: false,
          selected: null,
          onSelect: () => {},
          onError: (message) => {
            throw new Error(message);
          },
          autoStart: false,
          measure: true,
        })
      : await pixiRenderer(canvas);
  if (renderer instanceof VillageRenderer && !(await renderer.ready))
    throw new Error("Canvas assets failed to load.");
  const started = performance.now();
  let last = 0,
    reset = false;
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => {
        renderer.dispose();
        reject(new Error("Renderer benchmark did not finish."));
      },
      duration + warmup + 15000,
    );
    const tick = (time: number) => {
      try {
        const elapsed = Math.max(0, time - started);
        if (elapsed >= warmup && !reset) {
          renderer.resetMetrics();
          reset = true;
        }
        if (time - last >= 30) {
          const segment = Math.floor(elapsed / 12000) % 5;
          renderer.camera.center = {
            x: Math.sin(elapsed / 12000) * 65,
            y: 125 + Math.cos(elapsed / 17000) * 35,
          };
          renderer.camera.scale =
            renderer.camera.fitScale * (1.15 + 0.2 * Math.sin(elapsed / 5000));
          renderer.update({ selected: BUILDINGS[segment].id });
          renderer.paint(time);
          last = time;
        }
        if (elapsed >= duration + warmup) {
          clearTimeout(timeout);
          resolve();
        } else requestAnimationFrame(tick);
      } catch (error) {
        clearTimeout(timeout);
        renderer.dispose();
        reject(error);
      }
    };
    requestAnimationFrame(tick);
  });
  const result = renderer.stats();
  renderer.dispose();
  return result;
};
