"use client";

import { useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { ExternalLink, Loader2 } from "lucide-react";
import type { ToolEvent } from "@/lib/chat/types";

export type { ToolEvent };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolEvent[];
  streaming?: boolean;
};

export function MessageList({
  messages,
  error,
}: {
  messages: ChatMessage[];
  error: string | null;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, error]);

  if (messages.length === 0 && !error) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div
          className="text-center"
          style={{
            color: "var(--text-tertiary)",
            fontSize: 13,
            maxWidth: 440,
            lineHeight: 1.55,
          }}
        >
          Ask about the news in the selected window. Try a chip below, or type
          something like{" "}
          <span style={{ color: "var(--text-secondary)" }}>
            &ldquo;what are people saying about the EU summit?&rdquo;
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto">
      <ul className="flex flex-col gap-5 py-2">
        {messages.map((m) => (
          <li key={m.id}>
            <MessageBubble message={m} />
          </li>
        ))}
        {error && (
          <li>
            <div
              className="px-3 py-2 text-[13px]"
              style={{
                border: "0.5px solid var(--accent-danger)",
                color: "var(--accent-danger)",
                background: "transparent",
              }}
            >
              {error}
            </div>
          </li>
        )}
      </ul>
      <div ref={bottomRef} />
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";
  return (
    <div className={isUser ? "flex justify-end" : "flex justify-start"}>
      <div
        className="max-w-full md:max-w-[780px] min-w-0"
        style={{
          background: isUser ? "var(--bg-hover)" : "transparent",
          border: isUser ? "0.5px solid var(--border-subtle)" : "none",
          padding: isUser ? "10px 14px" : "0",
          fontSize: 13.5,
          lineHeight: 1.6,
          color: "var(--text-primary)",
          overflowWrap: "anywhere",
          wordBreak: "break-word",
        }}
      >
        {!isUser && (
          <div
            className="tabular"
            style={{
              fontSize: 11,
              fontWeight: 500,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "var(--text-tertiary)",
              marginBottom: 6,
            }}
          >
            Analyst
          </div>
        )}
        {message.tools && message.tools.length > 0 && (
          <ToolCallList tools={message.tools} />
        )}
        {isUser ? (
          <div style={{ whiteSpace: "pre-wrap" }}>{message.content}</div>
        ) : (
          <MarkdownContent content={message.content} streaming={!!message.streaming} />
        )}
      </div>
    </div>
  );
}

function ToolCallList({ tools }: { tools: ToolEvent[] }) {
  return (
    <div className="flex flex-col gap-1 mb-2">
      {tools.map((t, i) => (
        <div
          key={`${t.url}-${i}`}
          className="flex items-center gap-1.5 text-[12px]"
          style={{ color: "var(--text-tertiary)" }}
        >
          {t.status === "running" ? (
            <Loader2 size={12} className="animate-spin" />
          ) : (
            <ExternalLink size={12} />
          )}
          <span>
            {t.status === "running"
              ? "Fetching"
              : t.status === "ok"
              ? "Fetched"
              : "Fetch failed for"}
            :
          </span>
          <span style={{ color: "var(--text-secondary)" }} className="truncate max-w-[520px]">
            {t.url}
          </span>
        </div>
      ))}
    </div>
  );
}

function MarkdownContent({ content, streaming }: { content: string; streaming: boolean }) {
  if (content.length === 0 && streaming) {
    return (
      <span style={{ color: "var(--text-tertiary)", fontSize: 13 }}>
        <Loader2 size={12} className="inline-block mr-1.5 animate-spin align-[-2px]" />
        Thinking…
      </span>
    );
  }
  return (
    <div className="chat-markdown">
      <ReactMarkdown
        components={{
          a: ({ href, children, ...props }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--text-primary)", textDecoration: "underline" }}
              {...props}
            >
              {children}
            </a>
          ),
          p: ({ children }) => <p style={{ margin: "0 0 8px 0" }}>{children}</p>,
          ul: ({ children }) => <ul style={{ margin: "0 0 8px 0", paddingLeft: 20 }}>{children}</ul>,
          ol: ({ children }) => <ol style={{ margin: "0 0 8px 0", paddingLeft: 20 }}>{children}</ol>,
          li: ({ children }) => <li style={{ marginBottom: 3 }}>{children}</li>,
          h1: ({ children }) => <h3 style={headingStyle}>{children}</h3>,
          h2: ({ children }) => <h3 style={headingStyle}>{children}</h3>,
          h3: ({ children }) => <h3 style={headingStyle}>{children}</h3>,
          code: ({ children }) => (
            <code
              className="tabular"
              style={{
                background: "var(--bg-hover)",
                padding: "1px 5px",
                fontSize: 12.5,
                wordBreak: "break-all",
              }}
            >
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre
              style={{
                background: "var(--bg-hover)",
                padding: "8px 10px",
                fontSize: 12.5,
                whiteSpace: "pre-wrap",
                wordBreak: "break-word",
                overflowX: "auto",
                margin: "0 0 8px 0",
              }}
            >
              {children}
            </pre>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

const headingStyle: React.CSSProperties = {
  fontSize: 14,
  fontWeight: 500,
  margin: "10px 0 4px 0",
  color: "var(--text-primary)",
};
