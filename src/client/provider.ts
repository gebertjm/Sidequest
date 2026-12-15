export class ImageRequestError extends Error {
  constructor(
    public code: string,
    message: string,
    public retryAt?: number,
  ) {
    super(message);
  }
}
export interface ClientImageProvider {
  id: string;
  generate(input: { id: string; prompt: string }): Promise<Blob>;
  recover(id: string): Promise<Blob>;
}
async function send(url: string, options: RequestInit): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(120_000),
    });
  } catch {
    throw new ImageRequestError(
      "unknown",
      "The connection was interrupted. Your request may have completed. Use Check request to retrieve it; generation will not repeat.",
    );
  }
  if (
    response.ok &&
    response.status !== 202 &&
    /^image\/(jpeg|png)$/.test(response.headers.get("content-type") || "")
  ) {
    const blob = await response.blob();
    if (!blob.size || blob.size > 1_800_000)
      throw new ImageRequestError(
        "unknown",
        "The image response was incomplete. Check the saved request to retrieve it.",
      );
    return blob;
  }
  let error: { code?: string; message?: string; retryAt?: number } = {};
  try {
    error = (await response.json()).error || {};
  } catch {
    /* Sign-in redirects and gateway errors must never trigger a retry. */
  }
  throw new ImageRequestError(
    error.code || "unknown",
    error.message ||
      "The service could not confirm this request. Sign in again if needed, then check its result.",
    error.retryAt,
  );
}
// Provider adapters own network details. UI and IndexedDB know only this interface.
export const workersAI: ClientImageProvider = {
  id: "cloudflare",
  generate: (input) =>
    send("/api/images", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  recover: (id) =>
    send(`/api/images/${encodeURIComponent(id)}`, { method: "GET" }),
};
