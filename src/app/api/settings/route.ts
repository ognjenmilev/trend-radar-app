import { auth } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

type SettingsRow = {
  user_id: string;
  timezone: string;
  email: string | null;
  quiet_from: string | null;
  quiet_to: string | null;
  slack_webhook_url: string | null;
  paused: number;
  digest_enabled: number;
  digest_time: string;
  updated_at: string;
};

const ALLOWED_KEYS = new Set([
  "timezone",
  "email",
  "quiet_from",
  "quiet_to",
  "slack_webhook_url",
  "paused",
  "digest_enabled",
  "digest_time",
]);

function serialize(row: SettingsRow) {
  return {
    timezone: row.timezone,
    email: row.email,
    quiet_from: row.quiet_from,
    quiet_to: row.quiet_to,
    slack_webhook_url: row.slack_webhook_url,
    paused: row.paused === 1,
    digest_enabled: row.digest_enabled === 1,
    digest_time: row.digest_time,
    updated_at: row.updated_at,
  };
}

function ensureRow(db: ReturnType<typeof getDb>, userId: string): SettingsRow {
  let row = db
    .prepare("SELECT * FROM user_settings WHERE user_id = ?")
    .get(userId) as SettingsRow | undefined;
  if (!row) {
    db.prepare("INSERT INTO user_settings (user_id, timezone) VALUES (?, 'UTC')").run(userId);
    row = db
      .prepare("SELECT * FROM user_settings WHERE user_id = ?")
      .get(userId) as SettingsRow;
  }
  return row;
}

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  return Response.json(serialize(ensureRow(db, userId)));
}

export async function PATCH(request: Request) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  ensureRow(db, userId);

  const body = (await request.json()) as Record<string, unknown>;

  // Diagnostic: log when email is being changed so Railway logs can show
  // whether a PATCH is what's wiping it on deploys. No PII (only truthy/null).
  if ("email" in body) {
    const existing = db
      .prepare("SELECT email FROM user_settings WHERE user_id = ?")
      .get(userId) as { email: string | null } | undefined;
    const oldHas = !!existing?.email;
    const newHas = !!body.email;
    console.log(
      `[diag] settings PATCH email userId=${userId.slice(0, 8)}… old=${oldHas ? "set" : "null"} new=${newHas ? "set" : "null"}`
    );
  }

  const fields: string[] = [];
  const values: unknown[] = [];

  for (const [key, value] of Object.entries(body)) {
    if (!ALLOWED_KEYS.has(key)) {
      return Response.json({ error: `Unknown setting: ${key}` }, { status: 400 });
    }
    fields.push(`${key} = ?`);
    if (key === "paused" || key === "digest_enabled") {
      values.push(value ? 1 : 0);
    } else if (value === "" || value === null || value === undefined) {
      values.push(null);
    } else {
      values.push(value);
    }
  }

  if (fields.length === 0) {
    return Response.json({ error: "No fields to update" }, { status: 400 });
  }

  fields.push("updated_at = datetime('now')");
  values.push(userId);
  db.prepare(`UPDATE user_settings SET ${fields.join(", ")} WHERE user_id = ?`).run(...values);

  const row = db
    .prepare("SELECT * FROM user_settings WHERE user_id = ?")
    .get(userId) as SettingsRow;
  return Response.json(serialize(row));
}
