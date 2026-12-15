import { describe, it, expect, vi } from "vitest";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { authenticate, verifyAccessToken } from "../src/server/auth";
import {
  cloudflareProvider,
  MODEL,
  normalizeProviderError,
} from "../src/server/provider";
import { imageHandler } from "../src/server/images";
import { Ledger } from "../src/server/ledger";
import { ApiError, LIMITS, nextUTCDay, type Env } from "../src/server/types";
import { testDatabase } from "./d1";

const origin = "https://sidequest.example.com";
const base: Env = {
  APP_ORIGIN: origin,
  CF_ACCESS_TEAM_DOMAIN: "https://sidequest.cloudflareaccess.com",
  CF_ACCESS_AUD: "audience",
  ACCESS_ALLOWED_EMAILS: "owner@example.com",
  AI_GENERATION_ENABLED: "true",
  WORKERS_FREE_PLAN_CONFIRMED: "true",
};
const bytes = new Uint8Array([255, 216, 255, 224, 0, 8, 1, 2]);
const now = Date.UTC(2026, 10, 9, 12);
const post = (id = crypto.randomUUID(), prompt = "A wizard cottage") =>
  new Request(origin + "/api/images", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ id, prompt }),
  });
function fixture(
  generate = vi.fn(async () => ({ bytes, mime: "image/jpeg" as const })),
) {
  const database = testDatabase();
  let clock = now;
  const env = { ...base, IMAGE_DB: database.db, AI: { run: vi.fn() } };
  const handle = imageHandler({
    authenticate: async () => "owner",
    provider: () => ({ generate }),
    now: () => clock,
  });
  return {
    ...database,
    env,
    handle,
    generate,
    advance: (delta: number) => {
      clock += delta;
    },
  };
}

describe("Access authentication", () => {
  it("rejects absent config, absent JWT, cross-site POST and alternate hosts", async () => {
    await expect(authenticate(post(), {})).rejects.toMatchObject({
      code: "not_configured",
    });
    await expect(authenticate(post(), base)).rejects.toMatchObject({
      code: "auth_required",
    });
    const cross = post();
    cross.headers.set("Origin", "https://attacker.example");
    await expect(authenticate(cross, base)).rejects.toMatchObject({
      code: "forbidden",
    });
    await expect(
      authenticate(new Request("https://preview.pages.dev/api/images"), base),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
  it("cryptographically checks signature, issuer, audience, expiry and allowed email", async () => {
    const { privateKey, publicKey } = await generateKeyPair("RS256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test";
    const keys = createLocalJWKSet({ keys: [jwk] });
    const token = (overrides = {}) =>
      new SignJWT({ email: "owner@example.com", ...overrides })
        .setProtectedHeader({ alg: "RS256", kid: "test" })
        .setIssuer(base.CF_ACCESS_TEAM_DOMAIN!)
        .setAudience("audience")
        .setSubject("owner")
        .setIssuedAt()
        .setExpirationTime("1h")
        .sign(privateKey);
    expect(await verifyAccessToken(await token(), base, keys)).toBe("owner");
    await expect(
      verifyAccessToken(
        await token({ email: "stranger@example.com" }),
        base,
        keys,
      ),
    ).rejects.toMatchObject({ code: "auth_required" });
    await expect(
      verifyAccessToken(
        await token(),
        { ...base, CF_ACCESS_AUD: "wrong" },
        keys,
      ),
    ).rejects.toMatchObject({ code: "auth_required" });
    await expect(
      verifyAccessToken(
        await token(),
        {
          ...base,
          CF_ACCESS_TEAM_DOMAIN: "https://other.cloudflareaccess.com",
        },
        keys,
      ),
    ).rejects.toMatchObject({ code: "auth_required" });
    const expired = await new SignJWT({ email: "owner@example.com" })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(base.CF_ACCESS_TEAM_DOMAIN!)
      .setAudience("audience")
      .setSubject("owner")
      .setIssuedAt(1)
      .setExpirationTime(2)
      .sign(privateKey);
    await expect(verifyAccessToken(expired, base, keys)).rejects.toMatchObject({
      code: "auth_required",
    });
    const other = await generateKeyPair("RS256");
    const forged = await new SignJWT({ email: "owner@example.com" })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(base.CF_ACCESS_TEAM_DOMAIN!)
      .setAudience("audience")
      .setSubject("owner")
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(other.privateKey);
    await expect(verifyAccessToken(forged, base, keys)).rejects.toMatchObject({
      code: "auth_required",
    });
  });
});
describe("Workers AI adapter", () => {
  it("calls only the fixed model with four steps and decodes its documented base64 result", async () => {
    const run = vi.fn(async () => ({
      image: btoa(String.fromCharCode(...bytes)),
    }));
    const result = await cloudflareProvider({ AI: { run } }).generate(
      "A castle",
    );
    expect(run).toHaveBeenCalledExactlyOnceWith(MODEL, {
      prompt: "A castle",
      steps: 4,
    });
    expect(result.bytes).toEqual(bytes);
    expect(result.mime).toBe("image/jpeg");
  });
  it("normalizes quota, capacity, paid-plan and network failures without fallback or retries", async () => {
    expect(
      normalizeProviderError(new Error("3036: daily allocation"), now),
    ).toMatchObject({ code: "quota_exhausted", retryAt: nextUTCDay(now) });
    expect(
      normalizeProviderError(
        new Error("3040 Capacity temporarily exceeded"),
        now,
      ).code,
    ).toBe("provider_busy");
    expect(
      normalizeProviderError(new Error("5035 requires Workers Paid plan"), now)
        .code,
    ).toBe("free_unavailable");
    const run = vi.fn(async () => {
      throw new Error("network failed");
    });
    await expect(
      cloudflareProvider({ AI: { run } }).generate("A castle"),
    ).rejects.toMatchObject({ code: "generation_failed" });
    expect(run).toHaveBeenCalledTimes(1);
  });
  it.each([
    { image: "not valid base64!" },
    { image: btoa("<svg>unsafe</svg>") },
    { image: "A".repeat(2_500_000) },
    {},
  ])("rejects invalid image output", async (output) => {
    await expect(
      cloudflareProvider({ AI: { run: async () => output } }).generate(
        "A castle",
      ),
    ).rejects.toMatchObject({ code: "invalid_image" });
  });
});
describe("request lifecycle and SQL gate", () => {
  it("generates once, replays POST and GET, and never exposes another owner’s image", async () => {
    const f = fixture();
    const id = crypto.randomUUID();
    const first = await f.handle(post(id), f.env);
    expect(first.status).toBe(200);
    expect(first.headers.get("cache-control")).toBe("no-store");
    expect(new Uint8Array(await first.arrayBuffer())).toEqual(bytes);
    expect((await f.handle(post(id), f.env)).status).toBe(200);
    expect(
      (await f.handle(new Request(origin + "/api/images/" + id), f.env, id))
        .status,
    ).toBe(200);
    const other = imageHandler({
      authenticate: async () => "someone-else",
      now: () => now,
    });
    expect(
      (await other(new Request(origin + "/api/images/" + id), f.env, id))
        .status,
    ).toBe(404);
    expect(f.generate).toHaveBeenCalledTimes(1);
  });
  it("rejects reusing an ID with a different prompt", async () => {
    const f = fixture();
    const id = crypto.randomUUID();
    await f.handle(post(id), f.env);
    const result = await f.handle(post(id, "different prompt"), f.env);
    expect(result.status).toBe(409);
    expect(f.generate).toHaveBeenCalledTimes(1);
  });
  it("blocks duplicate in-flight POSTs and simultaneous different IDs before AI invocation", async () => {
    let release!: (value: { bytes: Uint8Array; mime: "image/jpeg" }) => void;
    let entered!: () => void;
    const started = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const generate = vi.fn(() => {
      entered();
      return new Promise<{ bytes: Uint8Array; mime: "image/jpeg" }>(
        (resolve) => {
          release = resolve;
        },
      );
    });
    const f = fixture(generate);
    const id = crypto.randomUUID();
    const first = f.handle(post(id), f.env);
    await started;
    expect((await f.handle(post(id), f.env)).status).toBe(202);
    expect((await f.handle(post(), f.env)).status).toBe(429);
    release({ bytes, mime: "image/jpeg" });
    expect((await first).status).toBe(200);
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("enforces the 30-second user interval and UTC daily limits with real SQL", async () => {
    const f = fixture();
    const ledger = new Ledger(f.db);
    expect(
      await ledger.reserve(crypto.randomUUID(), "owner", "hash", now),
    ).toBe(true);
    expect(
      await ledger.reserve(crypto.randomUUID(), "owner", "hash", now + 1),
    ).toBe(false);
    f.sqlite.exec("UPDATE image_requests SET status = 'failed'");
    for (let i = 1; i < LIMITS.userDaily; i++) {
      expect(
        await ledger.reserve(
          crypto.randomUUID(),
          "owner",
          "hash",
          now + i * 31_000,
        ),
      ).toBe(true);
      f.sqlite.exec("UPDATE image_requests SET status = 'failed'");
    }
    expect(
      await ledger.reserve(
        crypto.randomUUID(),
        "owner",
        "hash",
        now + LIMITS.userDaily * 31_000,
      ),
    ).toBe(false);
    expect((await ledger.denial("owner", now + 500_000)).code).toBe(
      "daily_limit",
    );
    for (let i = 0; i < LIMITS.globalDaily - LIMITS.userDaily; i++) {
      expect(
        await ledger.reserve(
          crypto.randomUUID(),
          "other" + i,
          "hash",
          now + 600_000 + i * 31_000,
        ),
      ).toBe(true);
      f.sqlite.exec("UPDATE image_requests SET status = 'failed'");
    }
    expect(
      await ledger.reserve(crypto.randomUUID(), "new", "hash", now + 1_000_000),
    ).toBe(false);
    expect(
      await ledger.reserve(
        crypto.randomUUID(),
        "owner",
        "hash",
        nextUTCDay(now),
      ),
    ).toBe(true);
  });
  it("persists quota circuit until midnight and never repeats the failed request", async () => {
    const generate = vi.fn(async () => {
      throw new ApiError(
        "quota_exhausted",
        "Daily quota exhausted",
        429,
        nextUTCDay(now),
      );
    });
    const f = fixture(generate);
    const id = crypto.randomUUID();
    expect((await f.handle(post(id), f.env)).status).toBe(429);
    expect((await f.handle(post(id), f.env)).status).toBe(409);
    f.advance(60_000);
    expect((await f.handle(post(), f.env)).status).toBe(429);
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("fails closed on missing binding, enable flag, free-plan confirmation and auth", async () => {
    const f = fixture();
    for (const env of [
      { ...f.env, AI_GENERATION_ENABLED: "false" },
      { ...f.env, WORKERS_FREE_PLAN_CONFIRMED: "false" },
      { ...f.env, AI: undefined },
      { ...f.env, IMAGE_DB: undefined },
    ])
      expect((await f.handle(post(), env)).status).toBe(503);
    const denied = imageHandler({
      authenticate: async () => {
        throw new ApiError("auth_required", "Sign in", 401);
      },
      provider: () => ({ generate: f.generate }),
    });
    expect((await denied(post(), f.env)).status).toBe(401);
    expect(f.generate).not.toHaveBeenCalled();
  });
  it("validates body size, content type, method, prompt and IDs before inference", async () => {
    const f = fixture();
    for (const request of [
      post("invalid"),
      post(crypto.randomUUID(), ""),
      post(crypto.randomUUID(), "a".repeat(2049)),
      new Request(origin + "/api/images", { method: "DELETE" }),
      new Request(origin + "/api/images", { method: "POST", body: "not json" }),
      new Request(origin + "/api/images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "x".repeat(20_000),
      }),
    ])
      expect((await f.handle(request, f.env)).status).toBeGreaterThanOrEqual(
        400,
      );
    expect(f.generate).not.toHaveBeenCalled();
  });
  it("does not repeat inference if persisting the result fails", async () => {
    const f = fixture();
    const id = crypto.randomUUID();
    const original = f.db.prepare.bind(f.db);
    f.db.prepare = ((sql: string) => {
      if (sql.includes("SET status = 'completed'"))
        throw new Error("D1 temporarily unavailable");
      return original(sql);
    }) as D1Database["prepare"];
    expect((await f.handle(post(id), f.env)).status).toBe(503);
    expect((await f.handle(post(id), f.env)).status).toBe(202);
    expect(f.generate).toHaveBeenCalledTimes(1);
  });
  it("expires temporary images without regenerating them; cleans tombstones after seven days", async () => {
    const f = fixture();
    const id = crypto.randomUUID();
    await f.handle(post(id), f.env);
    f.advance(86_400_001);
    expect(
      (await f.handle(new Request(origin + "/api/images/" + id), f.env, id))
        .status,
    ).toBe(410);
    expect((await f.handle(post(id), f.env)).status).toBe(410);
    expect(f.generate).toHaveBeenCalledTimes(1);
    const row = f.sqlite
      .prepare("SELECT image FROM image_requests WHERE id = ?")
      .get(id);
    expect(row?.image).toBeNull();
    f.advance(7 * 86_400_000);
    expect(
      (await f.handle(new Request(origin + "/api/images/" + id), f.env, id))
        .status,
    ).toBe(404);
  });
});
