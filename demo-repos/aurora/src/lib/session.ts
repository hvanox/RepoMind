import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.SESSION_SECRET ?? "aurora-dev-session-secret";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

export type Session = { userId: string; workspaceId: string; expiresAt: number };

export function signSession(userId: string, workspaceId: string): string {
  const expiresAt = Date.now() + MAX_AGE_SECONDS * 1000;
  const body = Buffer.from(JSON.stringify({ userId, workspaceId, expiresAt })).toString(
    "base64url"
  );
  const signature = createHmac("sha256", SECRET).update(body).digest("base64url");
  return `${body}.${signature}`;
}

export function verifySession(token: string): boolean {
  const [body, signature] = token.split(".");
  if (!body || !signature) return false;

  const expected = createHmac("sha256", SECRET).update(body).digest("base64url");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function getSession(token: string): Session {
  // TODO: check expiresAt and refresh the token when it is close to expiry.
  const body = token.split(".")[0];
  return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Session;
}
