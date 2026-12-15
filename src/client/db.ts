import { openDB, type DBSchema } from "idb";

export interface SavedImage {
  id: string;
  prompt: string;
  blob: Blob;
  createdAt: number;
  source: "cloudflare" | "import";
  model?: string;
}
export interface ImageJob {
  id: string;
  prompt: string;
  createdAt: number;
  status: "pending" | "unknown" | "failed";
  message?: string;
  retryAt?: number;
}
interface ImageDB extends DBSchema {
  images: { key: string; value: SavedImage; indexes: { "by-created": number } };
  jobs: { key: string; value: ImageJob };
  meta: {
    key: string;
    value: { key: string; retryAt: number; message: string };
  };
}
export const imageDB = () =>
  openDB<ImageDB>("sidequest-images", 1, {
    upgrade(db) {
      db.createObjectStore("images", { keyPath: "id" }).createIndex(
        "by-created",
        "createdAt",
      );
      db.createObjectStore("jobs", { keyPath: "id" });
      db.createObjectStore("meta", { keyPath: "key" });
    },
  });
export async function saveImage(image: SavedImage) {
  const db = await imageDB();
  const tx = db.transaction(["images", "jobs"], "readwrite");
  await tx.objectStore("images").put(image);
  await tx.objectStore("jobs").delete(image.id);
  await tx.done;
}
export async function listImages() {
  const db = await imageDB();
  return (await db.getAllFromIndex("images", "by-created")).reverse();
}
export async function deleteImage(id: string) {
  const db = await imageDB();
  await db.delete("images", id);
}
export async function saveJob(job: ImageJob) {
  const db = await imageDB();
  await db.put("jobs", job);
}
export async function listJobs() {
  const db = await imageDB();
  return db.getAll("jobs");
}
export async function deleteJob(id: string) {
  const db = await imageDB();
  await db.delete("jobs", id);
}
export async function saveCooldown(retryAt: number, message: string) {
  const db = await imageDB();
  await db.put("meta", { key: "cooldown", retryAt, message });
}
export async function getCooldown() {
  const db = await imageDB();
  return db.get("meta", "cooldown");
}

// A companion JSON record keeps the full prompt independently of Photos or
// browsers stripping metadata from exported images.
export function imageMetadata(image: SavedImage) {
  return JSON.stringify(
    {
      format: "sidequest-image-v1",
      id: image.id,
      prompt: image.prompt,
      createdAt: image.createdAt,
      source: image.source,
      model: image.model,
    },
    null,
    2,
  );
}
