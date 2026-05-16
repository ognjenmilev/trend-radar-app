"use client";

import { useState } from "react";
import { Menu, Radio } from "lucide-react";
import { UserButton } from "@clerk/nextjs";
import { Sidebar } from "@/components/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen flex" style={{ background: "var(--bg-base)" }}>
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />
      <main className="flex-1 min-w-0">
        {/* Mobile-only top bar with hamburger + brand */}
        <div
          className="md:hidden flex items-center justify-between px-4 h-12 sticky top-0 z-30"
          style={{
            background: "var(--bg-base)",
            borderBottom: "0.5px solid var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex items-center justify-center h-8 w-8 hover-bg hover-text-primary"
            style={{ color: "var(--text-primary)" }}
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <div className="flex items-center gap-1.5">
            <Radio size={14} style={{ color: "var(--text-primary)" }} />
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: "var(--text-primary)",
                letterSpacing: "-0.01em",
              }}
            >
              Trend Radar
            </span>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <UserButton />
          </div>
        </div>

        <div className="mx-auto max-w-[1200px] px-4 md:px-8 pt-4 md:pt-8 pb-16">
          {children}
        </div>
      </main>
    </div>
  );
}
