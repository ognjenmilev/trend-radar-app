"use client";

import { useEffect, useState } from "react";
import { useClerk } from "@clerk/nextjs";
import { PageHeader } from "@/components/ui/page-header";
import { SectionLabel } from "@/components/ui/section-label";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";

type Settings = {
  timezone: string;
  email: string | null;
  quiet_from: string | null;
  quiet_to: string | null;
  slack_webhook_url: string | null;
  paused: boolean;
  digest_enabled: boolean;
  digest_time: string;
};

const TIMEZONES = [
  "UTC",
  "America/Toronto",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Tokyo",
];

const fieldStyle: React.CSSProperties = { fontSize: 13, fontWeight: 500, color: "var(--text-primary)" };
const helperStyle: React.CSSProperties = { fontSize: 11, color: "var(--text-tertiary)", marginTop: 6 };

export default function SettingsPage() {
  const { signOut } = useClerk();
  const [server, setServer] = useState<Settings | null>(null);
  const [local, setLocal] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data: Settings) => {
        setServer(data);
        setLocal(data);
      })
      .catch(() => toast.error("Failed to load settings"));
  }, []);

  const dirty =
    !!server &&
    !!local &&
    JSON.stringify(server) !== JSON.stringify(local);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setLocal((prev) => (prev ? { ...prev, [key]: value } : prev));
  }

  async function save() {
    if (!local || !dirty) return;
    // Guard: clearing a previously-set email is almost always accidental.
    if (server?.email && !local.email) {
      if (!confirm("You're removing the notification email. Trend alerts will stop reaching your inbox. Save anyway?")) {
        return;
      }
    }
    setSaving(true);
    try {
      const payload = {
        timezone: local.timezone,
        email: local.email,
        quiet_from: local.quiet_from,
        quiet_to: local.quiet_to,
        slack_webhook_url: local.slack_webhook_url,
        paused: local.paused,
        digest_enabled: local.digest_enabled,
        digest_time: local.digest_time,
      };
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = (await res.json()) as Settings;
      setServer(updated);
      setLocal(updated);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    if (server) setLocal(server);
  }

  async function testSlack() {
    if (!local?.slack_webhook_url?.trim()) {
      toast.error("Enter a webhook URL first");
      return;
    }
    if (dirty) {
      toast.error("Save first, then send a test");
      return;
    }
    try {
      const res = await fetch("/api/settings/test-slack", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      toast.success("Test ping sent to Slack");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Test failed");
    }
  }

  async function exportData() {
    window.location.href = "/api/maintenance/export";
  }

  async function clearOld() {
    if (!confirm("Delete all trends older than 30 days? This can't be undone.")) return;
    try {
      const res = await fetch("/api/maintenance/clear-old", { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success(`Cleared ${data.cleared_clusters} old clusters`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Clear failed");
    }
  }

  async function deleteAccount() {
    const typed = prompt(
      "Type DELETE to permanently erase your account, all topics, alerts, channels, and settings. This cannot be undone."
    );
    if (typed !== "DELETE") return;
    setDeleting(true);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      await signOut({ redirectUrl: "/sign-in" });
    } catch (err) {
      setDeleting(false);
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  if (!local) {
    return (
      <>
        <PageHeader title="Settings" subtitle="Account, notifications, delivery preferences" />
        <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Loading…</div>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Account, notifications, delivery preferences" />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pb-24">
        <div className="md:col-span-2 flex flex-col gap-4">
          <Card variant="standard" className="flex flex-col gap-6">
            <SectionLabel className="!mb-0">Account</SectionLabel>
            <div
              style={{ height: "0.5px", background: "var(--border-subtle)" }}
            />
            <div>
              <label style={fieldStyle} className="block mb-2">Email</label>
              <Input
                type="email"
                placeholder="you@example.com"
                value={local.email ?? ""}
                onChange={(e) => update("email", e.target.value || null)}
              />
              <div style={helperStyle}>
                Address that receives alerts and the daily digest. Falls back to ALERT_EMAIL env if empty.
              </div>
            </div>

            <div>
              <label style={fieldStyle} className="block mb-2">Timezone</label>
              <Select value={local.timezone} onValueChange={(v) => update("timezone", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEZONES.map((tz) => (
                    <SelectItem key={tz} value={tz}>
                      {tz}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </Card>

          <Card variant="standard" className="flex flex-col gap-6">
            <SectionLabel className="!mb-0">Delivery</SectionLabel>
            <div
              style={{ height: "0.5px", background: "var(--border-subtle)" }}
            />
            <div>
              <label style={fieldStyle} className="block mb-2">Slack webhook URL</label>
              <div className="flex items-center gap-2">
                <Input
                  mono
                  type="url"
                  placeholder="https://hooks.slack.com/services/..."
                  value={local.slack_webhook_url ?? ""}
                  onChange={(e) => update("slack_webhook_url", e.target.value || null)}
                />
                <Button variant="ghost" size="md" onClick={testSlack} disabled={dirty}>
                  Send test
                </Button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <label style={fieldStyle}>Daily digest email</label>
                <div style={helperStyle}>One summary per day at the configured time.</div>
              </div>
              <Switch
                checked={local.digest_enabled}
                onCheckedChange={(c) => update("digest_enabled", c)}
              />
            </div>

            {local.digest_enabled && (
              <div>
                <label style={fieldStyle} className="block mb-2">Digest time</label>
                <Input
                  type="time"
                  value={local.digest_time}
                  onChange={(e) => update("digest_time", e.target.value)}
                  className="w-32"
                />
              </div>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card variant="standard" className="flex flex-col gap-6">
            <SectionLabel className="!mb-0">Notifications</SectionLabel>
            <div
              style={{ height: "0.5px", background: "var(--border-subtle)" }}
            />
            <div>
              <label style={fieldStyle} className="block mb-2">Quiet hours</label>
              <div className="flex items-center gap-2">
                <Input
                  type="time"
                  value={local.quiet_from ?? ""}
                  onChange={(e) => update("quiet_from", e.target.value || null)}
                  className="w-28"
                />
                <span style={{ fontSize: 13, color: "var(--text-tertiary)" }}>to</span>
                <Input
                  type="time"
                  value={local.quiet_to ?? ""}
                  onChange={(e) => update("quiet_to", e.target.value || null)}
                  className="w-28"
                />
              </div>
              <div style={helperStyle}>Display only for v1.</div>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <label style={fieldStyle}>Pause all alerts</label>
                <div style={helperStyle}>Stops queued alerts.</div>
              </div>
              <Switch checked={local.paused} onCheckedChange={(c) => update("paused", c)} />
            </div>
          </Card>

          <Card variant="standard" className="flex flex-col gap-3">
            <SectionLabel className="!mb-0">Maintenance</SectionLabel>
            <div
              style={{ height: "0.5px", background: "var(--border-subtle)" }}
            />
            <Button variant="secondary" onClick={exportData}>
              Export data
            </Button>
            <Button variant="ghost" onClick={clearOld}>
              Clear trends &gt; 30 days
            </Button>
          </Card>

          <Card
            variant="standard"
            className="flex flex-col gap-3"
            style={{ borderColor: "var(--accent-danger)" }}
          >
            <SectionLabel className="!mb-0">Danger zone</SectionLabel>
            <div style={{ height: "0.5px", background: "var(--border-subtle)" }} />
            <div style={helperStyle}>
              Permanently delete your account, all topics, alerts, content
              channels, and settings. This cannot be undone.
            </div>
            <Button variant="destructive" onClick={deleteAccount} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete account"}
            </Button>
          </Card>
        </div>
      </div>

      {dirty && (
        <div
          className="fixed bottom-0 right-0 left-0 md:left-[220px] flex items-center justify-between gap-3 px-4 md:px-8 py-4"
          style={{
            background: "var(--bg-elevated)",
            borderTop: "0.5px solid var(--border-default)",
            zIndex: 40,
          }}
        >
          <span style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            You have unsaved changes
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" onClick={discard} disabled={saving}>
              Discard
            </Button>
            <Button variant="primary" onClick={save} disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
