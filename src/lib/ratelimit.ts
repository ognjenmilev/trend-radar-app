import { getDb } from "@/lib/db";

export const HOURLY_LIMIT = 20;

function currentHourBucket(): string {
  return new Date().toISOString().slice(0, 13); // 'YYYY-MM-DDTHH'
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; remaining: 0; retryAfterSeconds: number };

// Atomic check-and-increment. Uses INSERT...ON CONFLICT to bump the bucket
// counter; if the post-bump value exceeds the limit, we roll the increment
// back so we don't shape-shift counts beyond the cap.
export function checkAndIncrement(userId: string): RateLimitResult {
  const db = getDb();
  const bucket = currentHourBucket();

  const row = db
    .prepare(
      `INSERT INTO ai_usage (user_id, hour_bucket, count) VALUES (?, ?, 1)
       ON CONFLICT(user_id, hour_bucket) DO UPDATE SET count = count + 1
       RETURNING count`
    )
    .get(userId, bucket) as { count: number };

  if (row.count > HOURLY_LIMIT) {
    db.prepare(
      "UPDATE ai_usage SET count = count - 1 WHERE user_id = ? AND hour_bucket = ?"
    ).run(userId, bucket);
    const minutesIntoHour = new Date().getMinutes() * 60 + new Date().getSeconds();
    return { ok: false, remaining: 0, retryAfterSeconds: 3600 - minutesIntoHour };
  }

  return { ok: true, remaining: Math.max(0, HOURLY_LIMIT - row.count) };
}

export function rateLimitResponse(result: Extract<RateLimitResult, { ok: false }>): Response {
  return Response.json(
    {
      error: "Rate limit exceeded",
      message: `You've hit ${HOURLY_LIMIT} AI requests this hour. Try again in ${Math.ceil(result.retryAfterSeconds / 60)} min.`,
    },
    {
      status: 429,
      headers: { "Retry-After": String(result.retryAfterSeconds) },
    }
  );
}
