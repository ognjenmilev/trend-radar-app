import { auth, clerkClient } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function DELETE() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();

  const erase = db.transaction(() => {
    // Children of topics with no cascade FK — must clear before topics.
    db.prepare(
      "DELETE FROM source_discovery_jobs WHERE topic_id IN (SELECT id FROM topics WHERE user_id = ?)"
    ).run(userId);

    // User-scoped tables. chat_messages cascades from chat_sessions; topic_channels
    // and content_channel_skills cascade from their parents.
    db.prepare("DELETE FROM ai_usage WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM alerts WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM chat_sessions WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM content_skills WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM content_channels WHERE user_id = ?").run(userId);
    db.prepare("DELETE FROM topics WHERE user_id = ?").run(userId);

    // Sources can't be hard-deleted: raw_items.source_id has no ON DELETE CASCADE
    // and the global news pool needs them. Reattribute to '__legacy__' so they
    // keep ingesting but become invisible to all signed-in users.
    db.prepare("UPDATE sources SET user_id = '__legacy__' WHERE user_id = ?").run(userId);

    db.prepare("DELETE FROM user_settings WHERE user_id = ?").run(userId);
  });

  try {
    erase();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[account] DB erase failed for ${userId.slice(0, 8)}…: ${message}`);
    return Response.json({ error: "Failed to erase account data" }, { status: 500 });
  }

  // After DB is clean, remove the Clerk user. If this fails the user just has
  // an orphan Clerk session pointing at empty data — sign-out is enough.
  try {
    const client = await clerkClient();
    await client.users.deleteUser(userId);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[account] Clerk delete failed for ${userId.slice(0, 8)}…: ${message}`);
    // Still return 200 — user data is gone, that's the contract.
  }

  return Response.json({ ok: true });
}
