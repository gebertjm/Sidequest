import { ApiError, LIMITS, nextUTCDay, type Env } from "./types";

export const MODEL = "@cf/black-forest-labs/flux-1-schnell";
export interface ImageResult {
  bytes: Uint8Array;
  mime: "image/jpeg" | "image/png";
}
export interface ImageProvider {
  generate(prompt: string): Promise<ImageResult>;
}
export function normalizeProviderError(
  error: unknown,
  now = Date.now(),
): ApiError {
  const value = error as { message?: string; code?: unknown; status?: number };
  const message = `${value?.code ?? ""} ${value?.message ?? ""}`;
  if (/3036|daily.*(neuron|allocat)|free.*(quota|allocat)/i.test(message))
    return new ApiError(
      "quota_exhausted",
      "The daily free AI quota is exhausted. Try after the next UTC reset, or import an image.",
      429,
      nextUTCDay(now),
    );
  if (/5035|paid plan|payment required/i.test(message))
    return new ApiError(
      "free_unavailable",
      "This model is unavailable on the current free plan. No paid fallback will be used. You can import an image instead.",
      503,
      nextUTCDay(now),
    );
  if (/3040|capacity|busy/i.test(message) || value?.status === 429)
    return new ApiError(
      "provider_busy",
      "The image service is busy. Wait before starting a new request; nothing is retried automatically.",
      429,
      now + 60_000,
    );
  return new ApiError(
    "generation_failed",
    "The provider did not return a usable image. This request will not be generated again automatically.",
    502,
    now + 30_000,
  );
}
export function cloudflareProvider(env: Env): ImageProvider {
  return {
    async generate(prompt) {
      if (!env.AI)
        throw new ApiError(
          "not_configured",
          "The AI binding is not configured.",
          503,
        );
      let result: unknown;
      try {
        result = await env.AI.run(MODEL, { prompt, steps: 4 });
      } catch (error) {
        throw normalizeProviderError(error);
      }
      const image = (result as { image?: unknown })?.image;
      if (
        typeof image !== "string" ||
        image.length > Math.ceil(LIMITS.imageBytes / 3) * 4
      )
        throw new ApiError(
          "invalid_image",
          "The provider returned an invalid or oversized image. This request will not be repeated.",
          502,
        );
      let bytes: Uint8Array;
      try {
        bytes = Uint8Array.from(atob(image), (char) => char.charCodeAt(0));
      } catch {
        throw new ApiError(
          "invalid_image",
          "The provider returned an invalid image.",
          502,
        );
      }
      const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
      const png = [137, 80, 78, 71, 13, 10, 26, 10].every(
        (byte, i) => bytes[i] === byte,
      );
      if (!jpeg && !png)
        throw new ApiError(
          "invalid_image",
          "The provider returned an unsupported image.",
          502,
        );
      return { bytes, mime: png ? "image/png" : "image/jpeg" };
    },
  };
}
