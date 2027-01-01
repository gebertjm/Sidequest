export type Point = { x: number; y: number };
export const WORLD = { x: -352, y: -145, width: 704, height: 555 };
export function iso(x: number, y: number): Point {
  return { x: (x - y) * 64, y: (x + y) * 32 };
}
export function inside(point: Point, polygon: readonly (readonly number[])[]) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i],
      [xj, yj] = polygon[j];
    if (
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi
    )
      result = !result;
  }
  return result;
}
export class Camera {
  width = 1;
  height = 1;
  scale = 1;
  fitScale = 1;
  center: Point = { x: 0, y: 125 };
  private initialized = false;
  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    const ratio = this.scale / this.fitScale;
    this.fitScale = Math.min(
      this.width / (WORLD.width + 32),
      this.height / (WORLD.height + 32),
    );
    this.scale = this.fitScale * (this.initialized ? ratio : 1.15);
    this.initialized = true;
    this.clamp();
  }
  reset() {
    this.center = { x: 0, y: 125 };
    this.scale = this.fitScale * 1.15;
    this.clamp();
  }
  screen(point: Point): Point {
    return {
      x: (point.x - this.center.x) * this.scale + this.width / 2,
      y: (point.y - this.center.y) * this.scale + this.height / 2,
    };
  }
  world(point: Point): Point {
    return {
      x: (point.x - this.width / 2) / this.scale + this.center.x,
      y: (point.y - this.height / 2) / this.scale + this.center.y,
    };
  }
  pan(dx: number, dy: number) {
    this.center.x -= dx / this.scale;
    this.center.y -= dy / this.scale;
    this.clamp();
  }
  zoom(
    factor: number,
    anchor: Point = { x: this.width / 2, y: this.height / 2 },
  ) {
    const before = this.world(anchor);
    this.scale = Math.max(
      this.fitScale * 0.7,
      Math.min(this.fitScale * 3.5, this.scale * factor),
    );
    const after = this.world(anchor);
    this.center.x += before.x - after.x;
    this.center.y += before.y - after.y;
    this.clamp();
  }
  focus(point: Point) {
    this.center = { ...point };
    this.clamp();
  }
  private clamp() {
    this.center.x = Math.max(
      WORLD.x,
      Math.min(WORLD.x + WORLD.width, this.center.x),
    );
    this.center.y = Math.max(
      WORLD.y,
      Math.min(WORLD.y + WORLD.height, this.center.y),
    );
  }
}
