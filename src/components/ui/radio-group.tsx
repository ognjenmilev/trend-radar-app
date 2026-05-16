"use client";

import { cn } from "@/lib/utils";

export interface RadioGroupOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
}

export function RadioGroup<T extends string>({
  value,
  onChange,
  options,
  name,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: RadioGroupOption<T>[];
  name: string;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-3 gap-1.5", className)}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={cn(
              "flex flex-col items-start gap-0.5 border-[0.5px] h-14 px-3 py-2 text-left transition-colors",
              active ? "border-[var(--border-focus)]" : "border-[var(--border-default)] hover-border-strong"
            )}
            style={{
              background: active ? "var(--bg-hover)" : "var(--bg-surface)",
              transitionDuration: "var(--duration-fast)",
            }}
          >
            <span
              style={{
                fontSize: 13,
                fontWeight: 500,
                color: active ? "var(--text-primary)" : "var(--text-secondary)",
                textTransform: "capitalize",
              }}
            >
              {opt.label}
            </span>
            {opt.hint && (
              <span style={{ fontSize: 11, color: "var(--text-tertiary)" }}>{opt.hint}</span>
            )}
            <input type="radio" name={name} value={opt.value} checked={active} readOnly className="sr-only" />
          </button>
        );
      })}
    </div>
  );
}
