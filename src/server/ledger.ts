import { ApiError, LIMITS, nextUTCDay } from "./types";
import type { ImageResult } from "./provider";

export interface RequestRecord {
  id: string;
  owner: string;
  fingerprint: string;
  created_at: number;
  status: "pending" | "completed" | "failed";
  image: number[] | ArrayBuffer | null;
  mime: string | null;
  error_code: string | null;
  retry_at: number | null;
}
export class Ledger {
  constructor(private db: D1Database) {}
  async cleanup(now: number) {
    await this.db.batch([
      this.db
        .prepare(
          "UPDATE image_requests SET image = NULL WHERE image IS NOT NULL AND created_at < ?",
        )
        .bind(now - 86_400_000),
      this.db
        .prepare("DELETE FROM image_requests WHERE created_at < ?")
        .bind(now - 7 * 86_400_000),
    ]);
  }
  get(id: string, owner: string) {
    return this.db
      .prepare("SELECT * FROM image_requests WHERE id = ? AND owner = ?")
      .bind(id, owner)
      .first<RequestRecord>();
  }
  async reserve(
    id: string,
    owner: string,
    fingerprint: string,
    now: number,
  ): Promise<boolean> {
    // All checks and the insertion run in ONE serialized SQL write. Concurrent
    // requests/isolates cannot bypass the rate, daily, circuit or idempotency gate.
    const result = await this.db
      .prepare(
        `INSERT INTO image_requests (id, owner, fingerprint, created_at, status)
      SELECT ?, ?, ?, ?, 'pending'
      WHERE NOT EXISTS (SELECT 1 FROM image_circuit WHERE retry_at > ?)
        AND (SELECT COUNT(*) FROM image_requests WHERE created_at >= ?) < ?
        AND (SELECT COUNT(*) FROM image_requests WHERE owner = ? AND created_at >= ?) < ?
        AND NOT EXISTS (SELECT 1 FROM image_requests WHERE owner = ? AND created_at > ?)
        AND NOT EXISTS (SELECT 1 FROM image_requests WHERE status = 'pending' AND created_at > ?)
      ON CONFLICT(id) DO NOTHING`,
      )
      .bind(
        id,
        owner,
        fingerprint,
        now,
        now,
        nextUTCDay(now) - 86_400_000,
        LIMITS.globalDaily,
        owner,
        nextUTCDay(now) - 86_400_000,
        LIMITS.userDaily,
        owner,
        now - LIMITS.intervalMs,
        now - LIMITS.pendingMs,
      )
      .run();
    return result.meta.changes === 1;
  }
  async denial(owner: string, now: number): Promise<ApiError> {
    const circuit = await this.db
      .prepare("SELECT * FROM image_circuit WHERE retry_at > ?")
      .bind(now)
      .first<{ error_code: string; retry_at: number }>();
    if (circuit)
      return new ApiError(
        circuit.error_code,
        circuit.error_code === "quota_exhausted"
          ? "The daily free quota is exhausted. Import an image or wait for the next UTC reset."
          : "The provider is temporarily unavailable. No request has been repeated.",
        429,
        circuit.retry_at,
      );
    const counts = await this.db
      .prepare(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN owner = ? THEN 1 ELSE 0 END) AS personal FROM image_requests WHERE created_at >= ?",
      )
      .bind(owner, nextUTCDay(now) - 86_400_000)
      .first<{ total: number; personal: number }>();
    if (
      (counts?.total ?? 0) >= LIMITS.globalDaily ||
      (counts?.personal ?? 0) >= LIMITS.userDaily
    )
      return new ApiError(
        "daily_limit",
        "Sidequest’s daily image limit has been reached. You can still import and view images.",
        429,
        nextUTCDay(now),
      );
    return new ApiError(
      "rate_limited",
      "Another image was requested recently or is still generating. Wait before starting a new request.",
      429,
      now + LIMITS.intervalMs,
    );
  }
  async complete(id: string, owner: string, result: ImageResult) {
    await this.db
      .prepare(
        "UPDATE image_requests SET status = 'completed', image = ?, mime = ? WHERE id = ? AND owner = ? AND status = 'pending'",
      )
      .bind(result.bytes.slice().buffer, result.mime, id, owner)
      .run();
  }
  async fail(id: string, owner: string, error: ApiError) {
    const statements = [
      this.db
        .prepare(
          "UPDATE image_requests SET status = 'failed', error_code = ?, retry_at = ? WHERE id = ? AND owner = ?",
        )
        .bind(error.code, error.retryAt ?? null, id, owner),
    ];
    if (error.retryAt)
      statements.push(
        this.db
          .prepare(
            `INSERT INTO image_circuit VALUES (1, ?, ?) ON CONFLICT(singleton) DO UPDATE SET error_code = excluded.error_code, retry_at = MAX(image_circuit.retry_at, excluded.retry_at)`,
          )
          .bind(error.code, error.retryAt),
      );
    await this.db.batch(statements);
  }
}
