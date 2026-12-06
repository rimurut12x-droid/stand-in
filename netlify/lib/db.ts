import { getDatabase } from "@netlify/database";
import { createHash, randomBytes } from "node:crypto";

export const db = () => getDatabase();

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
export const newKey = () => randomBytes(18).toString("base64url");

export function slugFor(name: string) {
  const base =
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24) || "standin";
  return `${base}-${randomBytes(3).toString("hex")}`;
}

/**
 * Fixed-window rate limit stored in Netlify Database.
 * Returns true when the caller is still under `limit` hits for the window.
 */
export async function allow(bucket: string, limit: number, windowSeconds: number): Promise<boolean> {
  const now = Date.now();
  const windowStart = new Date(now - (now % (windowSeconds * 1000))).toISOString();
  const rows = await db().sql<{ hits: number }>`
    INSERT INTO rate_hits (bucket, window_start, hits) VALUES (${bucket}, ${windowStart}, 1)
    ON CONFLICT (bucket, window_start) DO UPDATE SET hits = rate_hits.hits + 1
    RETURNING hits`;
  // Opportunistic cleanup of old windows.
  if (Math.random() < 0.02) await db().sql`DELETE FROM rate_hits WHERE window_start < NOW() - INTERVAL '2 days'`;
  return (rows[0]?.hits ?? 0) <= limit;
}
