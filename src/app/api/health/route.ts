// Public health endpoint for external uptime pingers (UptimeRobot, etc).
// Railway / similar platforms can suspend or kill the Node.js process on
// inactivity, which kills the in-process node-cron schedules. A 5-min ping
// from an external monitor keeps the process alive so the pipeline cron
// keeps ticking and email/Slack alerts go out without user interaction.
//
// Listed as public in middleware.ts so it doesn't require a Clerk session.
// Intentionally does no DB work — a stale or locked DB shouldn't fail the
// liveness check; that's what the actual cron's per-step error handling is for.

export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ ok: true, ts: new Date().toISOString() });
}
