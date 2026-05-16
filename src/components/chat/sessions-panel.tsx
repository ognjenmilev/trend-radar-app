"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/time";
import { Button } from "@/components/ui/button";

type Session = {
  id: number;
  title: string | null;
  window_hours: number;
  created_at: string;
  updated_at: string;
  message_count: number;
  last_message_at: string | null;
  preview: string | null;
};

export type SessionsPanelProps = {
  current: number | null;
  refreshKey?: number;
  onSelect: (id: number) => void;
  onNew: () => void;
  onDeleted?: (id: number) => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
};

function labelFor(s: Session): string {
  const raw = s.title?.trim() || s.preview?.trim() || "Untitled";
  return raw.replace(/\s+/g, " ");
}

export function SessionsPanel({
  current,
  refreshKey,
  onSelect,
  onNew,
  onDeleted,
  mobileOpen,
  onMobileClose,
}: SessionsPanelProps) {
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/chat/sessions");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as Session[];
      setSessions(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load history");
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions, refreshKey]);

  async function handleDelete(id: number) {
    if (!confirm("Delete this chat? This can't be undone.")) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/chat/sessions/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSessions((prev) => prev?.filter((s) => s.id !== id) ?? null);
      onDeleted?.(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40"
          style={{ background: "rgba(0,0,0,0.5)" }}
          onClick={onMobileClose}
          aria-hidden
        />
      )}
      <aside
        className={cn(
          "w-[280px] shrink-0 flex flex-col z-50",
          // Desktop: static, lives inside chat page flex layout
          "md:static md:translate-x-0 md:h-full",
          // Mobile: fixed drawer, slides in from left
          "fixed inset-y-0 left-0 h-screen transition-transform duration-200 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
        style={{
          background: "var(--bg-base)",
          borderRight: "0.5px solid var(--border-subtle)",
        }}
      >
        <div
          className="flex items-center justify-between px-3 py-3 gap-2"
          style={{ borderBottom: "0.5px solid var(--border-subtle)" }}
        >
          <span
            style={{
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.12em",
              textTransform: "uppercase",
              color: "var(--text-tertiary)",
            }}
          >
            History
          </span>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={onNew} title="Start a new chat">
              <Plus size={13} />
              <span>New</span>
            </Button>
            {onMobileClose && (
              <button
                type="button"
                onClick={onMobileClose}
                className="md:hidden flex items-center justify-center h-7 w-7 hover-bg hover-text-primary"
                style={{ color: "var(--text-secondary)" }}
                aria-label="Close history"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {sessions === null && !error && (
            <div
              className="px-2 py-3"
              style={{ fontSize: 12, color: "var(--text-tertiary)" }}
            >
              Loading…
            </div>
          )}
          {error && (
            <div
              className="px-2 py-3"
              style={{ fontSize: 12, color: "var(--accent-danger)" }}
            >
              {error}
            </div>
          )}
          {sessions && sessions.length === 0 && (
            <div
              className="px-2 py-3"
              style={{ fontSize: 12, color: "var(--text-tertiary)" }}
            >
              No previous chats yet. Send a message to start one.
            </div>
          )}
          {sessions && sessions.length > 0 && (
            <ul className="flex flex-col gap-0.5">
              {sessions.map((s) => {
                const isActive = s.id === current;
                const when = s.last_message_at ?? s.updated_at;
                return (
                  <li key={s.id}>
                    <div
                      className={cn(
                        "group flex items-center gap-1 pl-2.5 pr-1 py-2 cursor-pointer transition-colors",
                        isActive ? "border-l-2" : "hover-bg"
                      )}
                      style={{
                        borderLeftColor: isActive ? "var(--text-primary)" : "transparent",
                        background: isActive ? "var(--bg-elevated)" : "transparent",
                      }}
                      onClick={() => onSelect(s.id)}
                    >
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div
                          className="truncate"
                          style={{
                            fontSize: 13,
                            fontWeight: 500,
                            color: isActive
                              ? "var(--text-primary)"
                              : "var(--text-secondary)",
                          }}
                        >
                          {labelFor(s)}
                        </div>
                        <div
                          className="tabular"
                          style={{ fontSize: 11, color: "var(--text-tertiary)" }}
                        >
                          {timeAgo(when)} · {s.message_count} msg
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDelete(s.id);
                        }}
                        disabled={deletingId === s.id}
                        className="opacity-0 group-hover:opacity-100 flex items-center justify-center h-7 w-7 hover-text-primary transition-opacity"
                        style={{ color: "var(--text-tertiary)" }}
                        aria-label="Delete chat"
                        title="Delete chat"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </>
  );
}
