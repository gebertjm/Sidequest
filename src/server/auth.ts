import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { ApiError, type Env } from "./types";

const keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
export function authConfig(env: Env) {
  if (
    !env.APP_ORIGIN ||
    !env.CF_ACCESS_TEAM_DOMAIN ||
    !env.CF_ACCESS_AUD ||
    !env.ACCESS_ALLOWED_EMAILS
  )
    throw new ApiError(
      "not_configured",
      "Image generation has not been configured yet.",
      503,
    );
  const team = new URL(env.CF_ACCESS_TEAM_DOMAIN);
  const origin = new URL(env.APP_ORIGIN);
  if (
    team.protocol !== "https:" ||
    !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team.hostname) ||
    team.pathname !== "/" ||
    team.search ||
    team.hash ||
    team.port ||
    team.username ||
    team.password ||
    origin.protocol !== "https:" ||
    origin.origin !== env.APP_ORIGIN
  )
    throw new ApiError(
      "not_configured",
      "Image generation has not been configured yet.",
      503,
    );
  return {
    team: team.origin,
    origin: origin.origin,
    audience: env.CF_ACCESS_AUD,
    emails: env.ACCESS_ALLOWED_EMAILS.split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  };
}
export async function verifyAccessToken(
  token: string,
  env: Env,
  resolver?: JWTVerifyGetKey,
): Promise<string> {
  const config = authConfig(env);
  let keys = resolver;
  if (!keys) {
    if (!keySets.has(config.team))
      keySets.set(
        config.team,
        createRemoteJWKSet(new URL("/cdn-cgi/access/certs", config.team), {
          timeoutDuration: 5000,
        }),
      );
    keys = keySets.get(config.team)!;
  }
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: config.team,
      audience: config.audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
      clockTolerance: 5,
    });
    if (
      typeof payload.sub !== "string" ||
      !payload.sub ||
      typeof payload.email !== "string" ||
      !config.emails.includes(payload.email.toLowerCase())
    )
      throw new Error("Not allowed");
    return payload.sub;
  } catch {
    throw new ApiError(
      "auth_required",
      "Sign in to Sidequest with your allowed Cloudflare Access account, then check the request before generating again.",
      401,
    );
  }
}
export async function authenticate(
  request: Request,
  env: Env,
): Promise<string> {
  const { origin } = authConfig(env);
  if (
    new URL(request.url).origin !== origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new ApiError(
      "forbidden",
      "This address cannot use the image endpoint.",
      403,
    );
  if (request.method === "POST" && request.headers.get("origin") !== origin)
    throw new ApiError(
      "forbidden",
      "Image generation must be requested from Sidequest.",
      403,
    );
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token)
    throw new ApiError(
      "auth_required",
      "Sign in to Sidequest with your allowed Cloudflare Access account.",
      401,
    );
  return verifyAccessToken(token, env);
}
