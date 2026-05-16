"use client";

import { forwardRef } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const cardVariants = cva(
  "bg-[var(--bg-surface)] border-[0.5px] border-[var(--border-default)] transition-colors",
  {
    variants: {
      variant: {
        hero: "p-7",
        standard: "p-5",
        compact: "px-[18px] py-3.5",
      },
      interactive: {
        true: "hover-border-strong cursor-pointer",
        false: "",
      },
    },
    defaultVariants: { variant: "standard", interactive: false },
  }
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, interactive, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(cardVariants({ variant, interactive }), className)}
      style={{ transitionDuration: "var(--duration-fast)" }}
      {...props}
    />
  )
);
Card.displayName = "Card";
