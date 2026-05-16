import { auth } from "@clerk/nextjs/server";
import { listSessions } from "@/lib/chat/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const sessions = listSessions(userId);
  return Response.json(sessions);
}
