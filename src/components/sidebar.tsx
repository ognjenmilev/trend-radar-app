"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { UserButton } from "@clerk/nextjs";
import {
  Bell,
  Hash,
  Rss,
  Settings,
  Radio,
  Bookmark,
  Activity,
  Sparkles,
  MessageSquare,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { timeAgo } from "@/lib/time";
import { ThemeToggle } from "@/components/theme-toggle";

const workspace = [
  { label: "Alerts", path: "/dashboard", icon: Bell },
  { label: "Chat", path: "/dashboard/chat", icon: MessageSquare },
  { label: "Topics", path: "/dashboard/topics", icon: Hash },
  { label: "Sources", path: "/dashboard/sources", icon: Rss },
  { label: "Content", path: "/dashboard/content", icon: Sparkles },
  { label: "Settings", path: "/dashboard/settings", icon: Settings },
];

const tools = [
  { label: "Saved", path: "/dashboard/saved", icon: Bookmark, disabled: true },
  { label: "Activity", path: "/dashboard/activity", icon: Activity, disabled: true },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="tabular px-2 mb-2"
      style={{
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: "var(--text-tertiary)",
      }}
    >
      {children}
    </div>
  );
}

function NavItem({
  label,
  path,
  icon: Icon,
  disabled,
  active,
}: {
  label: string;
  path: string;
  icon: React.ComponentType<{ size?: number }>;
  disabled?: boolean;
  active?: boolean;
}) {
  const cls = cn(
    "flex items-center gap-2 h-8 pr-2.5 text-[13px] transition-colors",
    active ? "pl-[8.5px] border-l-2" : "pl-2.5",
    disabled && "cursor-default opacity-40"
  );
  const style = {
    fontWeight: 500,
    color: active ? "var(--text-primary)" : "var(--text-secondary)",
    background: active ? "var(--bg-elevated)" : "transparent",
    borderLeftColor: active ? "var(--text-primary)" : "transparent",
  } as React.CSSProperties;
  const content = (
    <>
      <Icon size={16} />
      <span>{label}</span>
    </>
  );
  if (disabled) {
    return (
      <span className={cls} style={style}>
        {content}
      </span>
    );
  }
  return (
    <Link href={path} className={cn(cls, "hover-bg hover-text-primary")} style={style}>
      {content}
    </Link>
  );
}

function LivePill() {
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function fetchStatus() {
      try {
        const res = await fetch("/api/status");
        if (!res.ok) return;
        const data = (await res.json()) as { lastSyncAt: string | null };
        if (!cancelled) setLastSyncAt(data.lastSyncAt);
      } catch {
        /* silent */
      }
    }
    fetchStatus();
    const fetchInterval = setInterval(fetchStatus, 30_000);
    const tickInterval = setInterval(() => tick((n) => n + 1), 10_000);
    return () => {
      cancelled = true;
      clearInterval(fetchInterval);
      clearInterval(tickInterval);
    };
  }, []);

  const label = lastSyncAt ? `Live · synced ${timeAgo(lastSyncAt)}` : "Live · waiting for sync";

  return (
    <div
      className="tabular flex items-center gap-1.5 px-2"
      style={{ fontSize: 11, color: "var(--text-secondary)" }}
    >
      <span
        className="inline-block w-1.5 h-1.5 rounded-full"
        style={{ background: "var(--accent-success)" }}
      />
      <span>{label}</span>
    </div>
  );
}

export function Sidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const pathname = usePathname();

  // Close mobile drawer on route change
  useEffect(() => {
    if (mobileOpen && onMobileClose) onMobileClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const isActive = (path: string) =>
    path === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(path);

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
      <nav
        className={cn(
          "w-[220px] shrink-0 flex flex-col z-50",
          // Desktop: sticky in flow
          "md:sticky md:top-0 md:h-screen md:translate-x-0",
          // Mobile: fixed drawer, slides in from left
          "fixed inset-y-0 left-0 h-screen transition-transform duration-200 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
        style={{
          background: "var(--bg-base)",
          borderRight: "0.5px solid var(--border-subtle)",
          padding: "20px 12px",
        }}
      >
        <div className="px-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio size={18} style={{ color: "var(--text-primary)" }} />
            <div className="flex flex-col leading-none">
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 500,
                  color: "var(--text-primary)",
                  letterSpacing: "-0.01em",
                }}
              >
                Trend Radar
              </span>
              <span
                className="font-data-sm"
                style={{ color: "var(--text-tertiary)", marginTop: 2, fontSize: 10 }}
              >
                Signal Center
              </span>
            </div>
          </div>
          {/* Mobile-only close button */}
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              className="md:hidden flex items-center justify-center h-8 w-8 hover-bg hover-text-primary"
              style={{ color: "var(--text-secondary)" }}
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          )}
        </div>
        <div className="mt-1.5 mb-8">
          <LivePill />
        </div>

        <SectionLabel>Workspace</SectionLabel>
        <ul className="flex flex-col gap-0.5">
          {workspace.map((item) => (
            <li key={item.path}>
              <NavItem {...item} active={isActive(item.path)} />
            </li>
          ))}
        </ul>

        <div className="h-6" />
        <SectionLabel>Tools</SectionLabel>
        <ul className="flex flex-col gap-0.5">
          {tools.map((item) => (
            <li key={item.path}>
              <NavItem {...item} active={false} />
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-between px-1">
          <UserButton />
          <div className="flex items-center gap-1">
            <div
              className="tabular hidden md:flex items-center gap-1 px-1.5 h-6"
              style={{
                fontSize: 10,
                color: "var(--text-tertiary)",
                border: "0.5px solid var(--border-subtle)",
              }}
            >
              <span>⌘K</span>
            </div>
            <ThemeToggle />
          </div>
        </div>
      </nav>
    </>
  );
}
