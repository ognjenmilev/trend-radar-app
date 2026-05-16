import { auth } from "@clerk/nextjs/server";
import { deleteSession, getSession, listMessages } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  if (id === null) return Response.json({ error: "Invalid id" }, { status: 400 });

  const session = getSession(id, userId);
  if (!session) return Response.json({ error: "Session not found" }, { status: 404 });

  const messages = listMessages(id);
  return Response.json({ session, messages });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { id: rawId } = await ctx.params;
  const id = parseId(rawId);
  if (id === null) return Response.json({ error: "Invalid id" }, { status: 400 });

  const ok = deleteSession(id, userId);
  if (!ok) return Response.json({ error: "Session not found" }, { status: 404 });
  return Response.json({ deleted: true });
}
