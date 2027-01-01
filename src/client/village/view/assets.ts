import manifest from "./assets/atlas.json";
import buildingsURL from "./assets/buildings.png";
import terrainURL from "./assets/terrain.png";
import charactersURL from "./assets/characters.png";
export type AtlasName = "buildings" | "terrain" | "characters";
export type Frame = { atlas: AtlasName; rect: number[]; pivot: number[] };
export const FRAMES = manifest.frames as Record<string, Frame>;
export const ATLAS_SIZES = manifest.atlases;
export const ATLAS_URLS = {
  buildings: buildingsURL,
  terrain: terrainURL,
  characters: charactersURL,
};
export async function loadAtlases(signal: AbortSignal) {
  const keys = Object.keys(ATLAS_URLS) as AtlasName[];
  const results = await Promise.allSettled(
    keys.map(async (key) => {
      const response = await fetch(ATLAS_URLS[key], {
        signal,
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("Village artwork unavailable.");
      return createImageBitmap(await response.blob());
    }),
  );
  if (signal.aborted || results.some((r) => r.status === "rejected")) {
    for (const result of results)
      if (result.status === "fulfilled") result.value.close();
    throw new Error("Village artwork unavailable.");
  }
  return Object.fromEntries(
    results.map((r, i) => [
      keys[i],
      (r as PromiseFulfilledResult<ImageBitmap>).value,
    ]),
  ) as Record<AtlasName, ImageBitmap>;
}
