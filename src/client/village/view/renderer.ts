import { Camera, type Point } from "./camera";
import type { NarrativeState } from "../narrative";
import { ATLAS_SIZES, FRAMES, loadAtlases, type AtlasName } from "./assets";
import {
  buildingPosition,
  pickBuilding,
  sceneSprites,
  type Appearance,
  type BuildingId,
} from "./scene";

export type RendererOptions = {
  appearance: Appearance | "current";
  restored?: readonly BuildingId[];
  celebrated?: boolean;
  narrative?: NarrativeState;
  reduced: boolean;
  selected: BuildingId | null;
  onSelect: (id: BuildingId | null) => void;
  onError: (message: string) => void;
  autoStart?: boolean;
  measure?: boolean;
};
export class VillageRenderer {
  readonly camera = new Camera();
  readonly ready: Promise<boolean>;
  private context: CanvasRenderingContext2D;
  private images?: Record<AtlasName, ImageBitmap>;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private frame = 0;
  private lastDraw = 0;
  private disposed = false;
  private pointers = new Map<number, Point>();
  private moved = false;
  private origin: Point = { x: 0, y: 0 };
  private cleanup: (() => void)[] = [];
  private lastPaint = 0;
  private samples: number[] = [];
  private costs: number[] = [];
  private rendered = 0;
  private visible = 0;
  private total = 0;
  constructor(
    private canvas: HTMLCanvasElement,
    private options: RendererOptions,
  ) {
    const context = canvas.getContext("2d", { alpha: false });
    if (!context)
      throw new Error(
        "The illustrated view is unavailable. Use the place list below.",
      );
    this.context = context;
    const listen = (
      target: EventTarget,
      name: string,
      listener: EventListener,
      opts?: AddEventListenerOptions,
    ) => {
      target.addEventListener(name, listener, opts);
      this.cleanup.push(() => target.removeEventListener(name, listener, opts));
    };
    listen(canvas, "pointerdown", this.down as EventListener);
    listen(canvas, "pointermove", this.move as EventListener);
    listen(canvas, "pointerup", this.up as EventListener);
    listen(canvas, "pointercancel", this.cancel as EventListener);
    listen(canvas, "lostpointercapture", this.cancel as EventListener);
    listen(canvas, "wheel", this.wheel as EventListener, { passive: false });
    listen(canvas, "keydown", this.key as EventListener);
    listen(canvas, "contextlost", (event) => {
      event.preventDefault();
      this.fail(
        "The illustrated view was interrupted. Your village is safe; use the place list or retry the view.",
      );
    });
    listen(document, "visibilitychange", () => {
      if (document.hidden) this.stop();
      else this.invalidate();
    });
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    this.resize();
    this.ready = loadAtlases(this.abort.signal)
      .then((images) => {
        if (this.disposed) {
          for (const image of Object.values(images)) image.close();
          return false;
        }
        this.images = images;
        this.invalidate();
        return true;
      })
      .catch(() => {
        if (!this.disposed)
          this.fail(
            "The village artwork could not load. Your discoveries are safe. Use the place list below or retry the view.",
          );
        return false;
      });
  }
  private local(event: PointerEvent | WheelEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  private down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    if (this.pointers.size === 0) {
      this.moved = false;
      this.origin = this.local(event);
    } else this.moved = true;
    this.pointers.set(event.pointerId, this.local(event));
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      /* Synthetic/cancelled pointers have no capture. */
    }
  };
  private move = (event: PointerEvent) => {
    const previous = this.pointers.get(event.pointerId);
    if (!previous) return;
    const next = this.local(event),
      before = [...this.pointers.values()];
    this.pointers.set(event.pointerId, next);
    const after = [...this.pointers.values()];
    if (after.length === 1) {
      const dx = next.x - previous.x,
        dy = next.y - previous.y;
      if (Math.hypot(next.x - this.origin.x, next.y - this.origin.y) > 5)
        this.moved = true;
      if (this.moved) this.camera.pan(dx, dy);
    } else if (after.length === 2) {
      const midpoint = (points: Point[]) => ({
        x: (points[0].x + points[1].x) / 2,
        y: (points[0].y + points[1].y) / 2,
      });
      const distance = (points: Point[]) =>
        Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
      const oldCenter = midpoint(before),
        center = midpoint(after);
      this.camera.pan(center.x - oldCenter.x, center.y - oldCenter.y);
      this.camera.zoom(distance(after) / Math.max(1, distance(before)), center);
    }
    this.invalidate();
  };
  private up = (event: PointerEvent) => {
    if (!this.pointers.has(event.pointerId)) return;
    if (this.pointers.size === 1 && !this.moved)
      this.options.onSelect(pickBuilding(this.camera.world(this.local(event))));
    this.pointers.delete(event.pointerId);
    try {
      this.canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* Already released. */
    }
  };
  private cancel = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId);
    this.moved = true;
  };
  private wheel = (event: WheelEvent) => {
    // Ordinary wheel scrolling still scrolls the page; Ctrl-wheel is explicit zoom.
    if (!event.ctrlKey) return;
    event.preventDefault();
    this.camera.zoom(
      Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.008),
      this.local(event),
    );
    this.invalidate();
  };
  private key = (event: KeyboardEvent) => {
    const keys: Record<string, () => void> = {
      ArrowUp: () => this.camera.pan(0, 40),
      ArrowDown: () => this.camera.pan(0, -40),
      ArrowLeft: () => this.camera.pan(40, 0),
      ArrowRight: () => this.camera.pan(-40, 0),
      "+": () => this.camera.zoom(1.2),
      "=": () => this.camera.zoom(1.2),
      "-": () => this.camera.zoom(1 / 1.2),
      Home: () => this.camera.reset(),
      Escape: () => this.options.onSelect(null),
    };
    if (keys[event.key]) {
      event.preventDefault();
      keys[event.key]();
      this.invalidate();
    }
  };
  resize() {
    if (this.disposed) return;
    const rect = this.canvas.getBoundingClientRect(),
      ratio = Math.min(devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.round(rect.width * ratio));
    this.canvas.height = Math.max(1, Math.round(rect.height * ratio));
    this.camera.resize(rect.width, rect.height);
    this.invalidate();
  }
  update(
    options: Partial<
      Pick<
        RendererOptions,
        | "appearance"
        | "reduced"
        | "selected"
        | "restored"
        | "celebrated"
        | "narrative"
      >
    >,
  ) {
    this.options = { ...this.options, ...options };
    this.stop();
    this.invalidate();
  }
  pan(dx: number, dy: number) {
    this.camera.pan(dx, dy);
    this.invalidate();
  }
  zoom(factor: number) {
    this.camera.zoom(factor);
    this.invalidate();
  }
  reset() {
    this.camera.reset();
    this.invalidate();
  }
  focus(id: BuildingId) {
    const at = buildingPosition(id);
    this.camera.focus({ x: at.x, y: at.y - 40 });
    this.invalidate();
  }
  private stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }
  private invalidate() {
    if (
      this.disposed ||
      this.options.autoStart === false ||
      document.hidden ||
      this.frame
    )
      return;
    this.frame = requestAnimationFrame((time) => this.tick(time));
  }
  private tick(time: number) {
    this.frame = 0;
    if (this.disposed || document.hidden) return;
    if (time - this.lastDraw >= 30 || this.options.reduced) {
      this.paint(time);
      this.lastDraw = time;
    }
    if (!this.options.reduced) this.invalidate();
  }
  paint(time: number) {
    if (this.disposed || !this.images) return;
    const start = performance.now(),
      ctx = this.context,
      cam = this.camera;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#294b55";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const ratioX = this.canvas.width / cam.width,
      ratioY = this.canvas.height / cam.height;
    ctx.setTransform(
      ratioX * cam.scale,
      0,
      0,
      ratioY * cam.scale,
      ratioX * (cam.width / 2 - cam.center.x * cam.scale),
      ratioY * (cam.height / 2 - cam.center.y * cam.scale),
    );
    const sprites = sceneSprites(
      time,
      this.options.appearance,
      this.options.reduced,
      this.options.restored,
      this.options.celebrated,
      this.options.narrative,
    );
    this.total = sprites.length;
    this.visible = 0;
    for (const [index, sprite] of sprites.entries()) {
      if (index === 49) {
        ctx.globalAlpha = 1;
        if (this.options.selected) {
          const at = buildingPosition(this.options.selected);
          ctx.beginPath();
          ctx.moveTo(at.x, at.y - 30);
          ctx.lineTo(at.x + 57, at.y);
          ctx.lineTo(at.x, at.y + 29);
          ctx.lineTo(at.x - 57, at.y);
          ctx.closePath();
          ctx.strokeStyle = "#fff2bb";
          ctx.lineWidth = 3 / cam.scale;
          ctx.stroke();
        }
      }
      const frame = FRAMES[sprite.key];
      if (!frame) continue;
      const [sx, sy, sw, sh] = frame.rect,
        [px, py] = frame.pivot;
      const x = sprite.x - px * sprite.scale,
        y = sprite.y - py * sprite.scale,
        w = sw * sprite.scale,
        h = sh * sprite.scale;
      const top = cam.screen({ x, y });
      if (
        top.x + w * cam.scale < 0 ||
        top.y + h * cam.scale < 0 ||
        top.x > cam.width ||
        top.y > cam.height
      )
        continue;
      ctx.globalAlpha = sprite.opacity ?? 1;
      ctx.drawImage(this.images[frame.atlas], sx, sy, sw, sh, x, y, w, h);
      if (
        sprite.key === "garden.repaired" ||
        sprite.key === "garden.flourishing"
      ) {
        const choice =
          this.options.appearance === "current" &&
          this.options.narrative?.choices["jun.garden"];
        if (choice) {
          ctx.save();
          ctx.translate(sprite.x + 22, sprite.y - 5);
          ctx.fillStyle = "#64513c";
          ctx.fillRect(-1, -16, 3, 20);
          ctx.fillStyle = choice === "shared" ? "#cfaa68" : "#658466";
          ctx.fillRect(-9, -17, 20, 8);
          if (choice === "quiet") {
            ctx.fillStyle = "#d9c799";
            ctx.fillRect(-7, -10, 16, 3);
          } else {
            ctx.fillStyle = "#fff1c2";
            ctx.fillRect(-6, -14, 12, 2);
          }
          ctx.restore();
        }
      }
      if (
        sprite.key.startsWith("mill.") &&
        sprite.key !== "mill.damaged" &&
        this.options.restored?.includes("mill")
      ) {
        ctx.save();
        ctx.translate(sprite.x + 39, sprite.y - 19);
        ctx.scale(13, 19);
        ctx.fillStyle = "#6a5945";
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#c3aa78";
        ctx.lineWidth = 0.13;
        ctx.stroke();
        ctx.rotate(this.options.reduced ? 0 : time / 1800);
        for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 4) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(angle) * 0.9, Math.sin(angle) * 0.9);
          ctx.stroke();
        }
        ctx.restore();
      }
      this.visible++;
    }
    ctx.globalAlpha = 1;
    this.rendered++;
    if (this.options.measure) {
      if (this.lastPaint && this.samples.length < 10000)
        this.samples.push(time - this.lastPaint);
      if (this.costs.length < 10000) this.costs.push(performance.now() - start);
      this.lastPaint = time;
    }
  }
  stats() {
    return {
      frames: this.rendered,
      visible: this.visible,
      total: this.total,
      intervals: [...this.samples],
      costs: [...this.costs],
      textureBytes: Object.values(ATLAS_SIZES).reduce(
        (sum, [w, h]) => sum + w * h * 4,
        0,
      ),
      backingBytes: this.canvas.width * this.canvas.height * 4,
    };
  }
  resetMetrics() {
    this.rendered = 0;
    this.samples = [];
    this.costs = [];
    this.lastPaint = 0;
  }
  private fail(message: string) {
    this.dispose();
    this.options.onError(message);
  }
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.stop();
    this.abort.abort();
    this.observer.disconnect();
    for (const cleanup of this.cleanup) cleanup();
    this.cleanup = [];
    this.pointers.clear();
    if (this.images)
      for (const image of Object.values(this.images)) image.close();
    this.images = undefined;
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}
