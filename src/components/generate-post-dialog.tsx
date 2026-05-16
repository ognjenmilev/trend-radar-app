"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { toast } from "@/components/ui/toaster";

type Channel = {
  id: number;
  name: string;
};

type ClusterRef = {
  clusterId: number;
  headline: string;
};

async function fetchChannels(): Promise<Channel[]> {
  const res = await fetch("/api/channels");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Channel[];
}

async function fetchPost(clusterId: number, channelId: number): Promise<string> {
  const res = await fetch("/api/generate-post", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ clusterId, channelId }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `HTTP ${res.status}`);
  }
  const data = (await res.json()) as { post: string };
  return data.post;
}

export function GeneratePostButton({
  cluster,
  size = 14,
}: {
  cluster: ClusterRef;
  size?: number;
}) {
  const [open, setOpen] = useState(false);
  const [channels, setChannels] = useState<Channel[] | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [post, setPost] = useState<string>("");
  const [generating, setGenerating] = useState(false);
  const [loadingChannels, setLoadingChannels] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingChannels(true);
    fetchChannels()
      .then((list) => {
        if (cancelled) return;
        setChannels(list);
        if (list.length > 0 && !selectedId) {
          setSelectedId(String(list[0].id));
        }
      })
      .catch((err) => {
        if (cancelled) return;
        toast.error(err instanceof Error ? err.message : "Failed to load channels");
      })
      .finally(() => {
        if (!cancelled) setLoadingChannels(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedId]);

  useEffect(() => {
    if (!open) {
      setPost("");
    }
  }, [open]);

  async function generate() {
    if (!selectedId) return;
    setGenerating(true);
    try {
      const text = await fetchPost(cluster.clusterId, Number(selectedId));
      setPost(text);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(post);
      toast.success("Copied to clipboard");
    } catch {
      toast.error("Clipboard unavailable");
    }
  }

  const hasChannels = channels !== null && channels.length > 0;
  const emptyChannels = channels !== null && channels.length === 0;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className="h-7 w-7 rounded-md flex items-center justify-center hover-bg hover-text-primary transition-colors shrink-0"
        style={{ color: "var(--text-tertiary)" }}
        aria-label="Generate social media post"
        title="Generate post"
      >
        <Sparkles size={size} />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader title="Generate post" />
          <DialogDescription>
            <span
              className="block truncate"
              style={{ color: "var(--text-secondary)" }}
              title={cluster.headline}
            >
              {cluster.headline}
            </span>
          </DialogDescription>

          <div className="mt-4 flex flex-col gap-4">
            {loadingChannels && (
              <div style={{ color: "var(--text-tertiary)", fontSize: 13 }}>Loading channels…</div>
            )}

            {emptyChannels && (
              <div
                className="p-4 rounded-md"
                style={{
                  border: "0.5px dashed var(--border-subtle)",
                  fontSize: 13,
                  color: "var(--text-secondary)",
                }}
              >
                No channels yet. Go to{" "}
                <Link
                  href="/dashboard/content"
                  className="underline hover-text-primary"
                  onClick={() => setOpen(false)}
                >
                  Content
                </Link>{" "}
                to add one.
              </div>
            )}

            {hasChannels && (
              <>
                <div>
                  <label
                    style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                    className="block mb-2"
                  >
                    Channel
                  </label>
                  <Select value={selectedId} onValueChange={setSelectedId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pick a channel" />
                    </SelectTrigger>
                    <SelectContent>
                      {channels!.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {post && (
                  <div>
                    <label
                      style={{ fontSize: 13, fontWeight: 500, color: "var(--text-primary)" }}
                      className="block mb-2"
                    >
                      Post
                    </label>
                    <Textarea
                      rows={10}
                      value={post}
                      readOnly
                      onFocus={(e) => e.currentTarget.select()}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={generating}>
              Close
            </Button>
            {hasChannels && post && (
              <Button variant="secondary" onClick={copy} disabled={generating}>
                <Copy size={14} />
                Copy
              </Button>
            )}
            {hasChannels && (
              <Button
                variant="primary"
                onClick={generate}
                disabled={generating || !selectedId}
              >
                {generating ? (
                  "Generating…"
                ) : post ? (
                  <>
                    <RefreshCw size={14} />
                    Regenerate
                  </>
                ) : (
                  <>
                    <Sparkles size={14} />
                    Generate
                  </>
                )}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
