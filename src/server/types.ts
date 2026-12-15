export interface Env {
  AI?: {
    run(
      model: string,
      input: { prompt: string; steps: number },
    ): Promise<unknown>;
  };
  IMAGE_DB?: D1Database;
  AI_GENERATION_ENABLED?: string;
  WORKERS_FREE_PLAN_CONFIRMED?: string;
  APP_ORIGIN?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
  ACCESS_ALLOWED_EMAILS?: string;
}
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public retryAt?: number,
  ) {
    super(message);
  }
}
export function errorResponse(error: unknown): Response {
  const known =
    error instanceof ApiError
      ? error
      : new ApiError(
          "unavailable",
          "The service is unavailable. No request will be retried automatically.",
          503,
        );
  const headers: Record<string, string> = {
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  };
  if (known.retryAt)
    headers["Retry-After"] = String(
      Math.max(1, Math.ceil((known.retryAt - Date.now()) / 1000)),
    );
  return Response.json(
    {
      error: {
        code: known.code,
        message: known.message,
        retryAt: known.retryAt,
      },
    },
    { status: known.status, headers },
  );
}
export const LIMITS = {
  globalDaily: 20,
  userDaily: 10,
  intervalMs: 30_000,
  pendingMs: 120_000,
  imageBytes: 1_800_000,
  promptLength: 2048,
};
export const nextUTCDay = (now: number) =>
  Math.floor(now / 86_400_000) * 86_400_000 + 86_400_000;
export const validId = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id,
  );
