"use client";

import { useEffect, useMemo, useState } from "react";
import { MoreHorizontal, Rss, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SectionLabel } from "@/components/ui/section-label";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiStrip, type KpiItem } from "@/components/ui/kpi-strip";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toaster";

type SourceType = "rss" | "reddit" | "google-news" | "bing-news" | "reddit-search";

const AUTO_TYPES: SourceType[] = ["google-news", "bing-news", "reddit-search"];

type Source = {
  id: number;
  name: string;
  url: string;
  type: SourceType;
  category: string | null;
  active: number;
  topic_id: number | null;
  items_24h: number;
};

const TYPE_ORDER: SourceType[] = ["rss", "reddit", "google-news", "bing-news", "reddit-search"];
const TYPE_LABEL: Record<SourceType, string> = {
  rss: "RSS",
  reddit: "Reddit",
  "google-news": "Google News",
  "bing-news": "Bing News",
  "reddit-search": "Reddit Search",
};

type AddForm = {
  name: string;
  url: string;
  type: "rss" | "reddit";
  category: string;
};

const blank: AddForm = { name: "", url: "", type: "rss", category: "" };

export default function SourcesPage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState<AddForm | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/sources");
    const data = (await res.json()) as Source[];
    setSources(data);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const grouped = useMemo(() => {
    const m = new Map<SourceType, Source[]>();
    for (const t of TYPE_ORDER) m.set(t, []);
    for (const s of sources) m.get(s.type)!.push(s);
    return m;
  }, [sources]);

  async function toggleActive(id: number) {
    try {
      const res = await fetch(`/api/sources/${id}`, { method: "PATCH" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const updated = await res.json();
      setSources((prev) =>
        prev.map((s) => (s.id === id ? { ...s, active: updated.active } : s))
      );
      toast.success(updated.active ? "Source resumed" : "Source paused");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Toggle failed");
    }
  }

  async function remove(id: number) {
    if (!confirm("Remove this source? Already-ingested items stay in the database.")) return;
    try {
      const res = await fetch(`/api/sources/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSources((prev) => prev.filter((s) => s.id !== id));
      toast.success("Source removed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  async function add() {
    if (!adding) return;
    if (!adding.name.trim() || !adding.url.trim()) {
      toast.error("Name and URL required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/sources", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: adding.name.trim(),
          url: adding.url.trim(),
          type: adding.type,
          category: adding.category.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await load();
      setAdding(null);
      toast.success("Source added");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Add failed");
    } finally {
      setSaving(false);
    }
  }

  const activeCount = sources.filter((s) => s.active === 1).length;
  const pausedCount = sources.length - activeCount;
  const items24h = sources.reduce((sum, s) => sum + s.items_24h, 0);
  const kpis: KpiItem[] = [
    { label: "Sources", value: sources.length, tone: "neutral" },
    { label: "Active", value: activeCount, tone: "success" },
    { label: "Paused", value: pausedCount, tone: pausedCount > 0 ? "warning" : "neutral" },
    { label: "Items 24h", value: items24h, tone: "neutral" },
  ];

  return (
    <>
      <PageHeader
        title="Sources"
        subtitle="Where your trends come from"
        action={
          <Button variant="primary" onClick={() => setAdding({ ...blank })}>
            <Plus size={14} />
            Add source
          </Button>
        }
      />

      {loading ? (
        <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Loading…</div>
      ) : sources.length === 0 ? (
        <EmptyState
          icon={Rss}
          title="No sources yet"
          description="Add an RSS feed or a Reddit subreddit to start ingesting headlines."
          action={
            <Button variant="primary" onClick={() => setAdding({ ...blank })}>
              <Plus size={14} />
              Add source
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-8">
            <KpiStrip items={kpis} />
          </div>
          <div className="flex flex-col gap-8">
          {TYPE_ORDER.map((type) => {
            const group = grouped.get(type) ?? [];
            if (group.length === 0) return null;
            return (
              <section key={type}>
                <div className="flex items-center gap-3 mb-4">
                  <SectionLabel count={group.length} className="!mb-0 shrink-0">
                    {TYPE_LABEL[type]}
                  </SectionLabel>
                  <div
                    className="flex-1"
                    style={{ height: "0.5px", background: "var(--border-subtle)" }}
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.map((s) => (
                    <Card key={s.id} variant="compact" className="flex flex-col gap-1.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex items-center gap-2">
                          <span
                            className="truncate"
                            style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}
                          >
                            {s.name}
                          </span>
                          {s.topic_id !== null && AUTO_TYPES.includes(s.type) && (
                            <Badge color="neutral">auto</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Switch
                            checked={s.active === 1}
                            onCheckedChange={() => toggleActive(s.id)}
                          />
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                className="h-7 w-7 flex items-center justify-center hover-bg hover-text-primary transition-colors"
                                style={{ color: "var(--text-tertiary)" }}
                                aria-label="Source actions"
                              >
                                <MoreHorizontal size={14} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => toggleActive(s.id)}>
                                {s.active ? "Pause" : "Resume"}
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem destructive onSelect={() => remove(s.id)}>
                                Remove
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                      <div
                        className="tabular truncate"
                        style={{ fontSize: 11, color: "var(--text-tertiary)" }}
                      >
                        {s.url}
                      </div>
                      <div
                        className="tabular"
                        style={{ fontSize: 11, color: "var(--text-tertiary)" }}
                      >
                        {s.items_24h} items last 24h
                        {s.category ? ` · ${s.category}` : ""}
                      </div>
                    </Card>
                  ))}
                </div>
              </section>
            );
          })}
          </div>
        </>
      )}

      <Dialog open={adding !== null} onOpenChange={(open) => !open && setAdding(null)}>
        <DialogContent>
          {adding && (
            <>
              <DialogHeader title="Add source" />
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
                    value={adding.name}
                    onChange={(e) => setAdding({ ...adding, name: e.target.value })}
                    placeholder="The Verge Frontpage"
                  />
                </div>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    URL or subreddit
                  </label>
                  <Input
                    mono
                    value={adding.url}
                    onChange={(e) => setAdding({ ...adding, url: e.target.value })}
                    placeholder={adding.type === "reddit" ? "programming" : "https://example.com/feed.xml"}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                      className="block mb-2"
                    >
                      Type
                    </label>
                    <Select
                      value={adding.type}
                      onValueChange={(v) =>
                        setAdding({ ...adding, type: v as "rss" | "reddit" })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="rss">RSS</SelectItem>
                        <SelectItem value="reddit">Reddit</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label
                      style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                      className="block mb-2"
                    >
                      Category <span style={{ color: "var(--text-tertiary)" }}>(optional)</span>
                    </label>
                    <Input
                      value={adding.category}
                      onChange={(e) => setAdding({ ...adding, category: e.target.value })}
                      placeholder="AI, Fintech, …"
                    />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setAdding(null)} disabled={saving}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={add} disabled={saving}>
                  {saving ? "Adding…" : "Add source"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
