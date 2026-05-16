"use client";

import { forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "tabular inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-medium bg-[var(--bg-elevated)] border-[0.5px] border-[var(--border-subtle)]",
  {
    variants: {
      color: {
        neutral: "text-[var(--text-secondary)]",
        success: "text-[var(--accent-success)]",
        warning: "text-[var(--accent-warning)]",
        info: "text-[var(--accent-info)]",
        danger: "text-[var(--accent-danger)]",
      },
    },
    defaultVariants: { color: "neutral" },
  }
);

export interface BadgeProps
  extends Omit<React.HTMLAttributes<HTMLSpanElement>, "color">,
    VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, color, ...props }, ref) => (
    <span ref={ref} className={cn(badgeVariants({ color }), className)} {...props} />
  )
);
Badge.displayName = "Badge";
