import { authenticate } from "./auth";
import { Ledger, type RequestRecord } from "./ledger";
import { ApiError, errorResponse, LIMITS, validId, type Env } from "./types";
import { cloudflareProvider, type ImageProvider } from "./provider";

const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  Vary: "Cf-Access-Jwt-Assertion",
};
function replay(record: RequestRecord, now: number): Response {
  if (record.status === "pending")
    throw new ApiError(
      "pending",
      "The request is still pending. Check its result later; checking never generates another image.",
      202,
      now + 10_000,
    );
  if (record.status === "failed")
    throw new ApiError(
      record.error_code || "generation_failed",
      "This image request did not complete. It will not be generated again. You can import an image or deliberately start a new request later.",
      409,
      record.retry_at ?? undefined,
    );
  if (!record.image || record.created_at < now - 86_400_000)
    throw new ApiError(
      "result_expired",
      "The temporary server copy has expired. Check your local gallery; this request will not be generated again.",
      410,
    );
  const bytes =
    record.image instanceof ArrayBuffer
      ? new Uint8Array(record.image)
      : new Uint8Array(record.image);
  return new Response(bytes, {
    headers: {
      ...headers,
      "Content-Type": record.mime || "image/jpeg",
      "X-Request-ID": record.id,
    },
  });
}
export function imageHandler(
  dependencies: {
    authenticate?: typeof authenticate;
    provider?: (env: Env) => ImageProvider;
    now?: () => number;
  } = {},
) {
  return async (
    request: Request,
    env: Env,
    requestId?: string,
  ): Promise<Response> => {
    try {
      if (
        !["GET", "POST"].includes(request.method) ||
        (request.method === "GET" && !requestId) ||
        (request.method === "POST" && requestId)
      )
        throw new ApiError(
          "method_not_allowed",
          "This method is not supported.",
          405,
        );
      const owner = await (dependencies.authenticate || authenticate)(
        request,
        env,
      );
      if (!env.IMAGE_DB)
        throw new ApiError(
          "not_configured",
          "The image request ledger is not configured.",
          503,
        );
      const ledger = new Ledger(env.IMAGE_DB);
      const now = (dependencies.now || Date.now)();
      await ledger.cleanup(now);
      if (request.method === "GET") {
        if (!validId(requestId!))
          throw new ApiError("invalid_request", "Invalid request ID.");
        const previous = await ledger.get(requestId!, owner);
        if (!previous)
          throw new ApiError(
            "not_found",
            "No image request was found for this account. No new image was generated.",
            404,
          );
        return replay(previous, now);
      }
      if (
        !(request.headers.get("content-type") || "").match(
          /^application\/json(?:;|$)/i,
        )
      )
        throw new ApiError("invalid_request", "Send a JSON prompt.", 415);
      if (Number(request.headers.get("content-length") || 0) > 16_384)
        throw new ApiError(
          "invalid_request",
          "The prompt request is too large.",
          413,
        );
      const reader = request.body?.getReader();
      if (!reader)
        throw new ApiError("invalid_request", "A prompt is required.");
      let text = "";
      let size = 0;
      const decoder = new TextDecoder();
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 16_384) {
          await reader.cancel();
          throw new ApiError(
            "invalid_request",
            "The prompt request is too large.",
            413,
          );
        }
        text += decoder.decode(part.value, { stream: true });
      }
      text += decoder.decode();
      let body: { id?: unknown; prompt?: unknown };
      try {
        body = JSON.parse(text);
      } catch {
        throw new ApiError("invalid_request", "The request is not valid JSON.");
      }
      if (
        !body ||
        typeof body.id !== "string" ||
        !validId(body.id) ||
        typeof body.prompt !== "string" ||
        !body.prompt.trim() ||
        body.prompt.length > LIMITS.promptLength
      )
        throw new ApiError(
          "invalid_request",
          "Provide a prompt from 1 to 2,048 characters and a valid request ID.",
        );
      const prompt = body.prompt.trim();
      const fingerprint = Array.from(
        new Uint8Array(
          await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(prompt),
          ),
        ),
      )
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join("");
      const previous = await ledger.get(body.id, owner);
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw new ApiError(
            "request_conflict",
            "This request ID was already used with a different prompt.",
            409,
          );
        return replay(previous, now);
      }
      if (
        env.AI_GENERATION_ENABLED !== "true" ||
        env.WORKERS_FREE_PLAN_CONFIRMED !== "true" ||
        !env.AI
      )
        throw new ApiError(
          "generation_disabled",
          "Generation is disabled until the owner configures Cloudflare’s free AI plan. You can import images in the meantime.",
          503,
        );
      if (!(await ledger.reserve(body.id, owner, fingerprint, now))) {
        const duplicate = await ledger.get(body.id, owner);
        if (duplicate) {
          if (duplicate.fingerprint !== fingerprint)
            throw new ApiError(
              "request_conflict",
              "This request ID was already used with a different prompt.",
              409,
            );
          return replay(duplicate, now);
        }
        throw await ledger.denial(owner, now);
      }
      let result;
      try {
        result = await (dependencies.provider || cloudflareProvider)(
          env,
        ).generate(prompt);
      } catch (error) {
        const safe =
          error instanceof ApiError
            ? error
            : new ApiError(
                "generation_failed",
                "The image provider did not complete the request. It will not be repeated.",
                502,
              );
        await ledger.fail(body.id, owner, safe);
        throw safe;
      }
      // If saving fails after inference, leave the reservation pending. Replays
      // must NEVER invoke the model a second time, even after a disconnect.
      await ledger.complete(body.id, owner, result);
      return new Response(result.bytes, {
        headers: {
          ...headers,
          "Content-Type": result.mime,
          "X-Request-ID": body.id,
        },
      });
    } catch (error) {
      return errorResponse(error);
    }
  };
}
