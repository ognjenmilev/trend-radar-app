"use client";

import { useEffect, useRef, useState } from "react";
import { MoreHorizontal, Hash, Plus, Loader2, CheckCircle2, AlertCircle, Radar } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { LevelSlider, type LevelOption } from "@/components/ui/level-slider";
import { KpiStrip, type KpiItem } from "@/components/ui/kpi-strip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toaster";

type DiscoveryStatus = "idle" | "pending" | "running" | "done" | "failed";

type Topic = {
  id: number;
  name: string;
  keywords: string;
  alert_level: number;
  alerts_24h: number;
  has_google_news: 0 | 1;
  discovery_status: DiscoveryStatus;
  discovery_last_run_at: string | null;
  channel_ids: number[];
};

type Channel = {
  id: number;
  name: string;
  include_in_alerts: boolean;
};

type DiscoveryStatusResponse = {
  status: DiscoveryStatus;
  last_run_at: string | null;
  last_job: {
    id: number;
    status: string;
    feeds_found: number;
    feeds_added: number;
    error: string | null;
    started_at: string | null;
    finished_at: string | null;
  } | null;
};

const ALERT_LEVELS: LevelOption[] = [
  {
    value: 1,
    label: "Mute",
    outcome:
      "You won't get notifications about this topic. It still appears on your dashboard so you can browse it, but nothing interrupts you.",
  },
  {
    value: 2,
    label: "Background",
    outcome:
      "You'll only hear about this topic when it's clearly trending — many outlets covering the same story. Expect very few notifications.",
  },
  {
    value: 3,
    label: "Standard",
    outcome:
      "You'll get notified once a story is solid — several outlets are already on it. The right balance for most topics.",
  },
  {
    value: 4,
    label: "Sharp",
    outcome:
      "You'll get notified early, as soon as a couple of outlets pick up the story. You catch things faster but see more borderline alerts.",
  },
  {
    value: 5,
    label: "Critical",
    outcome:
      "You'll be notified the moment a single credible outlet mentions this topic. Use only for topics where missing 30 minutes matters.",
  },
];

const alertLevelBadgeColor = (
  level: number
): "neutral" | "info" | "success" | "warning" =>
  level >= 5 ? "warning" : level === 4 ? "success" : level === 3 ? "info" : "neutral";

const alertLevelLabel = (level: number) =>
  ALERT_LEVELS.find((o) => o.value === level)?.label ?? `Level ${level}`;

type FormState = {
  id?: number;
  name: string;
  keywords: string;
  alert_level: number;
  channel_ids: number[];
};

const blankForm: FormState = {
  name: "",
  keywords: "",
  alert_level: 3,
  channel_ids: [],
};

function DiscoveryBadge({
  status,
  job,
}: {
  status: DiscoveryStatus;
  job: DiscoveryStatusResponse["last_job"] | null;
}) {
  if (status === "idle") return null;
  if (status === "pending" || status === "running") {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full"
        style={{
          fontSize: 11,
          color: "var(--text-tertiary)",
          background: "var(--surface-2)",
        }}
        title="Searching for publisher RSS feeds"
      >
        <Loader2 size={11} className="animate-spin" />
        discovering…
      </span>
    );
  }
  if (status === "done") {
    const added = job?.feeds_added ?? 0;
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full"
        style={{ fontSize: 11, color: "var(--text-tertiary)" }}
        title={
          job
            ? `Found ${job.feeds_found}, added ${job.feeds_added} (${job.finished_at ?? ""})`
            : undefined
        }
      >
        <CheckCircle2 size={11} />
        {added > 0 ? `+${added} feeds` : "no new feeds"}
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded"
      style={{ fontSize: 11, color: "var(--text-warning, #c0392b)" }}
      title={job?.error ?? "Discovery failed"}
    >
      <AlertCircle size={11} />
      failed
    </span>
  );
}

export default function TopicsPage() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<FormState | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastJobs, setLastJobs] = useState<Record<number, DiscoveryStatusResponse["last_job"]>>({});
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function load() {
    const [topicsRes, channelsRes] = await Promise.all([
      fetch("/api/topics"),
      fetch("/api/channels"),
    ]);
    const topicsData = (await topicsRes.json()) as Topic[];
    const channelsData = channelsRes.ok ? ((await channelsRes.json()) as Channel[]) : [];
    setTopics(topicsData);
    setChannels(channelsData);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const active = topics.some(
      (t) => t.discovery_status === "pending" || t.discovery_status === "running"
    );
    if (active && !pollRef.current) {
      pollRef.current = setInterval(() => load(), 3000);
    } else if (!active && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (!active && pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [topics]);

  useEffect(() => {
    const needsJobFetch = topics.filter(
      (t) =>
        (t.discovery_status === "done" || t.discovery_status === "failed") &&
        lastJobs[t.id] === undefined
    );
    if (needsJobFetch.length === 0) return;
    for (const t of needsJobFetch) {
      fetch(`/api/topics/${t.id}/discovery-status`)
        .then((r) => r.json())
        .then((data: DiscoveryStatusResponse) => {
          setLastJobs((prev) => ({ ...prev, [t.id]: data.last_job }));
        })
        .catch(() => {});
    }
  }, [topics, lastJobs]);

  async function rediscover(topicId: number) {
    try {
      const res = await fetch(`/api/topics/${topicId}/rediscover`, { method: "POST" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      setTopics((prev) =>
        prev.map((t) => (t.id === topicId ? { ...t, discovery_status: "pending" } : t))
      );
      setLastJobs((prev) => {
        const next = { ...prev };
        delete next[topicId];
        return next;
      });
      toast.success("Feed discovery started");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Discovery failed");
    }
  }

  function openAdd() {
    setEditing({ ...blankForm });
  }

  function openEdit(t: Topic) {
    setEditing({
      id: t.id,
      name: t.name,
      keywords: t.keywords,
      alert_level: t.alert_level,
      channel_ids: t.channel_ids ?? [],
    });
  }

  async function save() {
    if (!editing) return;
    if (!editing.name.trim() || !editing.keywords.trim()) {
      toast.error("Name and keywords required");
      return;
    }
    setSaving(true);
    try {
      const isEdit = editing.id !== undefined;
      const url = isEdit ? `/api/topics/${editing.id}` : "/api/topics";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editing.name.trim(),
          keywords: editing.keywords.trim(),
          alert_level: editing.alert_level,
          channel_ids: editing.channel_ids,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
      setEditing(null);
      toast.success(isEdit ? "Topic updated" : "Topic added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: number) {
    if (!confirm("Delete this topic? The linked Google News source will also be removed.")) return;
    try {
      const res = await fetch(`/api/topics/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setTopics((prev) => prev.filter((t) => t.id !== id));
      toast.success("Topic deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const totalAlerts24h = topics.reduce((sum, t) => sum + t.alerts_24h, 0);
  const linkedFeeds = topics.filter((t) => t.has_google_news).length;
  const discoveryActive = topics.filter(
    (t) => t.discovery_status === "pending" || t.discovery_status === "running"
  ).length;
  const kpis: KpiItem[] = [
    { label: "Topics", value: topics.length, tone: "neutral" },
    { label: "Linked feeds", value: linkedFeeds, tone: "success" },
    { label: "Alerts 24h", value: totalAlerts24h, tone: "neutral" },
    {
      label: "Discovery active",
      value: discoveryActive,
      tone: discoveryActive > 0 ? "info" : "neutral",
    },
  ];

  return (
    <>
      <PageHeader
        title="Topics"
        subtitle="Watch lists feeding your alerts"
        action={
          <Button variant="primary" onClick={openAdd}>
            <Plus size={14} />
            Add topic
          </Button>
        }
      />

      {loading ? (
        <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Loading…</div>
      ) : topics.length === 0 ? (
        <EmptyState
          icon={Hash}
          title="No topics yet"
          description="Add your first to start tracking stories that match your keywords."
          action={
            <Button variant="primary" onClick={openAdd}>
              <Plus size={14} />
              Add topic
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-8">
            <KpiStrip items={kpis} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={openAdd}
              className="border-[0.5px] border-dashed transition-colors flex flex-col items-center justify-center gap-2 p-5 min-h-[120px] hover-border-strong"
              style={{
                borderColor: "var(--border-default)",
                background: "transparent",
                color: "var(--text-secondary)",
                transitionDuration: "var(--duration-fast)",
              }}
            >
              <Plus size={18} />
              <span className="font-label-caps">New topic</span>
            </button>
            {topics.map((t) => {
              const kw = t.keywords
                .split(",")
                .map((k) => k.trim())
                .filter(Boolean);
              const preview = kw.slice(0, 5).join(", ");
              const extra = kw.length > 5 ? ` +${kw.length - 5} more` : "";
              return (
              <Card
                key={t.id}
                variant="standard"
                interactive
                onClick={() => openEdit(t)}
                className="flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className="truncate"
                      style={{
                        fontSize: 14,
                        fontWeight: 500,
                        color: "var(--text-primary)",
                      }}
                    >
                      {t.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <DiscoveryBadge status={t.discovery_status} job={lastJobs[t.id] ?? null} />
                    <Badge color={alertLevelBadgeColor(t.alert_level)}>
                      {alertLevelLabel(t.alert_level)}
                    </Badge>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <button
                          className="h-7 w-7 flex items-center justify-center hover-bg hover-text-primary transition-colors"
                          style={{ color: "var(--text-tertiary)" }}
                          aria-label="Topic actions"
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem onSelect={() => openEdit(t)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={
                            t.discovery_status === "pending" || t.discovery_status === "running"
                          }
                          onSelect={() => rediscover(t.id)}
                        >
                          <Radar size={14} /> Discover feeds
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => remove(t.id)}>
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
                <div
                  className="truncate"
                  style={{ fontSize: 13, color: "var(--text-secondary)" }}
                >
                  {preview}
                  {extra}
                </div>
                <div
                  className="tabular"
                  style={{ fontSize: 11, color: "var(--text-tertiary)" }}
                >
                  {t.alerts_24h} alerts last 24h
                  {t.has_google_news ? " · Linked Google News source" : ""}
                </div>
              </Card>
              );
            })}
          </div>
        </>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          {editing && (
            <>
              <DialogHeader title={editing.id ? "Edit topic" : "Add topic"} />
              <DialogDescription>
                Keywords are comma-separated substrings that match headlines.
              </DialogDescription>

              <div className="mt-4 flex flex-col gap-4">
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Name
                  </label>
                  <Input
                    autoFocus
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="AI governance and regulation"
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Keywords
                  </label>
                  <Textarea
                    rows={3}
                    value={editing.keywords}
                    onChange={(e) => setEditing({ ...editing, keywords: e.target.value })}
                    placeholder="EU AI Act, AI regulation, NIST AI, AI executive order"
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Alert level
                  </label>
                  <LevelSlider
                    name="alert_level"
                    value={editing.alert_level}
                    onChange={(v) => setEditing({ ...editing, alert_level: v })}
                    options={ALERT_LEVELS}
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Generate posts for these channels
                  </label>
                  {channels.length === 0 ? (
                    <div
                      style={{ fontSize: 12, color: "var(--text-tertiary)" }}
                    >
                      No channels yet. Create one in Content first to attach it here.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {channels.map((ch) => {
                        const active = editing.channel_ids.includes(ch.id);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() =>
                              setEditing({
                                ...editing,
                                channel_ids: active
                                  ? editing.channel_ids.filter((id) => id !== ch.id)
                                  : [...editing.channel_ids, ch.id],
                              })
                            }
                            className="px-2.5 h-7 rounded-full border-[0.5px] transition-colors"
                            style={{
                              background: active ? "var(--bg-elevated)" : "var(--bg-surface)",
                              borderColor: active
                                ? "var(--border-focus)"
                                : "var(--border-default)",
                              color: active ? "var(--text-primary)" : "var(--text-secondary)",
                              fontSize: 12,
                              fontWeight: active ? 500 : 400,
                            }}
                          >
                            {ch.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div
                    style={{ fontSize: 11, color: "var(--text-tertiary)", marginTop: 6 }}
                  >
                    Selected channels generate a post per alert from this topic, included in the email/Slack body.
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setEditing(null)} disabled={saving}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={save} disabled={saving}>
                  {saving ? "Saving…" : editing.id ? "Save" : "Add topic"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
