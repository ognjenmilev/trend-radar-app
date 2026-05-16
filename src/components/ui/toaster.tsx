"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      theme="system"
      toastOptions={{
        style: {
          background: "var(--bg-elevated)",
          color: "var(--text-primary)",
          border: "0.5px solid var(--border-default)",
          borderRadius: "var(--radius-lg)",
          fontFamily: "var(--font-inter), system-ui, sans-serif",
          fontSize: 13,
          padding: "12px 14px",
        },
        duration: 4000,
      }}
    />
  );
}

export { toast } from "sonner";
