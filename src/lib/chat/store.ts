import { getDb } from "@/lib/db";
import type { ToolEvent } from "@/lib/chat/types";

const MAX_TITLE_CHARS = 60;

export type StoredRole = "user" | "assistant";

export type StoredMessage = {
  id: number;
  session_id: number;
  role: StoredRole;
  content: string;
  tools: ToolEvent[] | null;
  created_at: string;
};

export type StoredSession = {
  id: number;
  title: string | null;
  window_hours: number;
  created_at: string;
  updated_at: string;
};

export type StoredSessionWithPreview = StoredSession & {
  message_count: number;
  last_message_at: string | null;
  preview: string | null;
};

export function createSession(userId: string, windowHours: number): StoredSession {
  const db = getDb();
  const info = db
    .prepare("INSERT INTO chat_sessions (user_id, window_hours) VALUES (?, ?)")
    .run(userId, windowHours);
  return getSession(Number(info.lastInsertRowid), userId)!;
}

export function getSession(id: number, userId: string): StoredSession | null {
  const db = getDb();
  const row = db
    .prepare(
      "SELECT id, title, window_hours, created_at, updated_at FROM chat_sessions WHERE id = ? AND user_id = ?"
    )
    .get(id, userId) as StoredSession | undefined;
  return row ?? null;
}

export function listSessions(userId: string): StoredSessionWithPreview[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT
         s.id, s.title, s.window_hours, s.created_at, s.updated_at,
         (SELECT COUNT(*) FROM chat_messages m WHERE m.session_id = s.id) AS message_count,
         (SELECT MAX(created_at) FROM chat_messages m WHERE m.session_id = s.id) AS last_message_at,
         (SELECT content FROM chat_messages m WHERE m.session_id = s.id AND m.role = 'user' ORDER BY m.id ASC LIMIT 1) AS preview
       FROM chat_sessions s
       WHERE s.user_id = ?
       ORDER BY COALESCE(
         (SELECT MAX(created_at) FROM chat_messages m WHERE m.session_id = s.id),
         s.created_at
       ) DESC`
    )
    .all(userId) as StoredSessionWithPreview[];
}

export function deleteSession(id: number, userId: string): boolean {
  const db = getDb();
  const info = db
    .prepare("DELETE FROM chat_sessions WHERE id = ? AND user_id = ?")
    .run(id, userId);
  return info.changes > 0;
}

export function listMessages(sessionId: number): StoredMessage[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, session_id, role, content, tools_json, created_at FROM chat_messages WHERE session_id = ? ORDER BY id ASC"
    )
    .all(sessionId) as Array<{
      id: number;
      session_id: number;
      role: StoredRole;
      content: string;
      tools_json: string | null;
      created_at: string;
    }>;

  return rows.map((r) => ({
    id: r.id,
    session_id: r.session_id,
    role: r.role,
    content: r.content,
    tools: parseTools(r.tools_json),
    created_at: r.created_at,
  }));
}

export function appendMessage(
  sessionId: number,
  role: StoredRole,
  content: string,
  tools: ToolEvent[] | null = null
): number {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO chat_messages (session_id, role, content, tools_json) VALUES (?, ?, ?, ?)"
    )
    .run(sessionId, role, content, tools && tools.length > 0 ? JSON.stringify(tools) : null);
  touchSession(sessionId, role === "user" ? content : null);
  return Number(info.lastInsertRowid);
}

function touchSession(sessionId: number, maybeTitleSource: string | null): void {
  const db = getDb();
  if (maybeTitleSource) {
    const row = db
      .prepare("SELECT title FROM chat_sessions WHERE id = ?")
      .get(sessionId) as { title: string | null } | undefined;
    if (row && !row.title) {
      const title = maybeTitleSource.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_CHARS);
      db.prepare(
        "UPDATE chat_sessions SET title = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(title, sessionId);
      return;
    }
  }
  db.prepare("UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?").run(
    sessionId
  );
}

function parseTools(raw: string | null): ToolEvent[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as ToolEvent[];
  } catch {
    /* fall through */
  }
  return null;
}
