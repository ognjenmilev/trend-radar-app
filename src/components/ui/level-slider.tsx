"use client";

import { cn } from "@/lib/utils";

export interface LevelOption {
  value: number;
  label: string;
  outcome: string;
}

export function LevelSlider({
  value,
  onChange,
  options,
  name,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  options: LevelOption[];
  name?: string;
  className?: string;
}) {
  const active = options.find((o) => o.value === value) ?? options[0];

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {options.map((opt) => {
          const isActive = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={isActive}
              aria-label={opt.label}
              className={cn(
                "flex items-center justify-center border-[0.5px] h-9 px-2 transition-colors",
                isActive
                  ? "border-[var(--border-focus)]"
                  : "border-[var(--border-default)] hover-border-strong"
              )}
              style={{
                background: isActive ? "var(--bg-hover)" : "var(--bg-surface)",
                transitionDuration: "var(--duration-fast)",
              }}
            >
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 500,
                  color: isActive ? "var(--text-primary)" : "var(--text-tertiary)",
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                }}
              >
                {opt.label}
              </span>
              {name && (
                <input
                  type="radio"
                  name={name}
                  value={opt.value}
                  checked={isActive}
                  readOnly
                  className="sr-only"
                />
              )}
            </button>
          );
        })}
      </div>
      <p
        aria-live="polite"
        style={{
          fontSize: 12,
          lineHeight: 1.55,
          color: "var(--text-secondary)",
          minHeight: "2.4em",
        }}
      >
        <span style={{ color: "var(--text-primary)", fontWeight: 500 }}>{active.label}</span>
        {" — "}
        {active.outcome}
      </p>
    </div>
  );
}
