"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { History, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { WindowSelect } from "@/components/chat/window-select";
import { ChipRow } from "@/components/chat/chip-row";
import { MessageInput, type MessageInputHandle } from "@/components/chat/message-input";
import { MessageList, type ChatMessage } from "@/components/chat/message-list";
import { SessionsPanel } from "@/components/chat/sessions-panel";
import type { ToolEvent } from "@/lib/chat/types";

const PREF_KEY = "trend-radar:chat-prefs:v1";
const DEFAULT_WINDOW = 24;

type Prefs = {
  sessionId: number | null;
  windowHours: number;
};

type StoredMessage = {
  id: number;
  role: "user" | "assistant";
  content: string;
  tools: ToolEvent[] | null;
  created_at: string;
};

function loadPrefs(): Prefs {
  if (typeof window === "undefined") return { sessionId: null, windowHours: DEFAULT_WINDOW };
  try {
    const raw = window.localStorage.getItem(PREF_KEY);
    if (!raw) return { sessionId: null, windowHours: DEFAULT_WINDOW };
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      sessionId:
        typeof parsed.sessionId === "number" && parsed.sessionId > 0
          ? parsed.sessionId
          : null,
      windowHours:
        typeof parsed.windowHours === "number" ? parsed.windowHours : DEFAULT_WINDOW,
    };
  } catch {
    return { sessionId: null, windowHours: DEFAULT_WINDOW };
  }
}

function savePrefs(prefs: Prefs) {
  try {
    window.localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}

function randomClientId(): string {
  return "c_" + Math.random().toString(36).slice(2, 10);
}

function hydrate(messages: StoredMessage[]): ChatMessage[] {
  return messages.map((m) => ({
    id: `s_${m.id}`,
    role: m.role,
    content: m.content,
    tools: m.tools ?? undefined,
  }));
}

export default function ChatPage() {
  const [hydrated, setHydrated] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [windowHours, setWindowHours] = useState(DEFAULT_WINDOW);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [sessionsRefreshKey, setSessionsRefreshKey] = useState(0);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<MessageInputHandle>(null);

  const loadSession = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/chat/sessions/${id}`);
      if (res.status === 404) {
        setSessionId(null);
        setMessages([]);
        return false;
      }
      if (!res.ok) return false;
      const data = (await res.json()) as {
        messages: StoredMessage[];
        session: { window_hours: number };
      };
      setMessages(hydrate(data.messages));
      if (typeof data.session.window_hours === "number") {
        setWindowHours(data.session.window_hours);
      }
      setError(null);
      return true;
    } catch {
      return false;
    }
  }, []);

  // Hydrate from localStorage + fetch prior messages.
  useEffect(() => {
    const prefs = loadPrefs();
    setWindowHours(prefs.windowHours);
    setSessionId(prefs.sessionId);

    if (prefs.sessionId) {
      loadSession(prefs.sessionId).finally(() => setHydrated(true));
    } else {
      setHydrated(true);
    }
  }, [loadSession]);

  useEffect(() => {
    if (!hydrated) return;
    savePrefs({ sessionId, windowHours });
  }, [sessionId, windowHours, hydrated]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (trimmed.length === 0 || streaming) return;

      setError(null);
      setInput("");

      const userMsg: ChatMessage = {
        id: randomClientId(),
        role: "user",
        content: trimmed,
      };
      const assistantMsg: ChatMessage = {
        id: randomClientId(),
        role: "assistant",
        content: "",
        tools: [],
        streaming: true,
      };
      const assistantLocalId = assistantMsg.id;

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
      setStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sessionId: sessionId ?? null,
            message: trimmed,
            window: windowHours,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
          throw new Error(body.error || `HTTP ${res.status}`);
        }
        if (!res.body) throw new Error("No response body");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        const patch = (id: string, update: (m: ChatMessage) => ChatMessage) => {
          setMessages((prev) => prev.map((m) => (m.id === id ? update(m) : m)));
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl;
          while ((nl = buffer.indexOf("\n")) !== -1) {
            const line = buffer.slice(0, nl);
            buffer = buffer.slice(nl + 1);
            if (line.trim().length === 0) continue;
            let evt: Record<string, unknown>;
            try {
              evt = JSON.parse(line);
            } catch {
              continue;
            }
            if (evt.type === "session") {
              const id = Number(evt.id);
              if (Number.isFinite(id) && id > 0) setSessionId(id);
            } else if (evt.type === "text") {
              const delta = typeof evt.content === "string" ? evt.content : "";
              patch(assistantLocalId, (m) => ({ ...m, content: m.content + delta }));
            } else if (evt.type === "tool_start") {
              const url = typeof evt.url === "string" ? evt.url : "";
              patch(assistantLocalId, (m) => ({
                ...m,
                tools: [...(m.tools ?? []), { name: "fetch_article", url, status: "running" }],
              }));
            } else if (evt.type === "tool_end") {
              const url = typeof evt.url === "string" ? evt.url : "";
              const status = evt.status === "ok" ? "ok" : "error";
              patch(assistantLocalId, (m) => ({
                ...m,
                tools: (m.tools ?? []).map((t, idx, arr) =>
                  idx === arr.length - 1 && t.url === url && t.status === "running"
                    ? { ...t, status }
                    : t
                ),
              }));
            } else if (evt.type === "error") {
              const msg = typeof evt.message === "string" ? evt.message : "Unknown error";
              setError(msg);
            }
          }
        }

        patch(assistantLocalId, (m) => ({ ...m, streaming: false }));
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          setMessages((prev) => prev.filter((m) => m.id !== assistantLocalId));
        } else {
          const msg = err instanceof Error ? err.message : String(err);
          setError(msg);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantLocalId ? { ...m, streaming: false } : m
            )
          );
          toast.error("Chat failed", { description: msg });
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
        // Refresh sessions panel so a freshly-created session shows up and
        // existing ones bubble to the top with updated message counts.
        setSessionsRefreshKey((k) => k + 1);
      }
    },
    [sessionId, streaming, windowHours]
  );

  function handleSendClick() {
    send(input);
  }

  function handleChipSend(text: string) {
    send(text);
  }

  function handleChipFill(text: string) {
    inputRef.current?.setValue(text);
  }

  function startNewChat() {
    if (streaming) return;
    setSessionId(null);
    setMessages([]);
    setError(null);
    setInput("");
    setMobileHistoryOpen(false);
    toast.success("Started a new chat");
  }

  async function handleSelectSession(id: number) {
    if (streaming || id === sessionId) {
      setMobileHistoryOpen(false);
      return;
    }
    abortRef.current?.abort();
    setError(null);
    setInput("");
    setSessionId(id);
    setMobileHistoryOpen(false);
    await loadSession(id);
  }

  function handleSessionDeleted(id: number) {
    if (id === sessionId) {
      setSessionId(null);
      setMessages([]);
    }
  }

  return (
    <>
      <PageHeader
        title="Chat with news"
        subtitle="Ask questions about clusters in the selected window. History is saved."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="md"
              onClick={() => setMobileHistoryOpen(true)}
              className="md:hidden"
              title="Show chat history"
              aria-label="Show chat history"
            >
              <History size={14} />
            </Button>
            <WindowSelect value={windowHours} onChange={setWindowHours} disabled={streaming} />
            <Button
              variant="secondary"
              size="md"
              onClick={startNewChat}
              disabled={streaming || (sessionId === null && messages.length === 0)}
              title="Start a new chat (keeps the current one in history)"
            >
              <Plus size={14} />
              <span>New chat</span>
            </Button>
          </div>
        }
      />

      <div
        className="flex gap-4"
        style={{ height: "calc(100vh - 220px)", minHeight: 420 }}
      >
        <SessionsPanel
          current={sessionId}
          refreshKey={sessionsRefreshKey}
          onSelect={handleSelectSession}
          onNew={startNewChat}
          onDeleted={handleSessionDeleted}
          mobileOpen={mobileHistoryOpen}
          onMobileClose={() => setMobileHistoryOpen(false)}
        />
        <div className="flex-1 min-w-0 flex flex-col">
          <MessageList messages={messages} error={error} />
          <div className="pt-3 pb-1 flex flex-col gap-2">
            <ChipRow onSend={handleChipSend} onFill={handleChipFill} disabled={streaming} />
            <MessageInput
              ref={inputRef}
              value={input}
              onChange={setInput}
              onSend={handleSendClick}
              disabled={streaming}
              streaming={streaming}
            />
          </div>
        </div>
      </div>
    </>
  );
}
