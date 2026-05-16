"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--text-primary)] text-[var(--bg-base)] border-[0.5px] border-[var(--text-primary)] hover:opacity-85",
        secondary:
          "bg-transparent text-[var(--text-primary)] border-[0.5px] border-[var(--border-default)] hover-bg hover-border-strong",
        ghost:
          "bg-transparent text-[var(--text-secondary)] border-[0.5px] border-transparent hover-bg hover-text-primary",
        destructive:
          "bg-[var(--accent-danger)] text-white border-[0.5px] border-[var(--accent-danger)] hover:opacity-90",
      },
      size: {
        sm: "h-7 px-2.5 text-[12px]",
        md: "h-8 px-3 text-[13px]",
        lg: "h-9 px-4 text-[13px]",
        icon: "h-8 w-8 p-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  trailingArrow?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, trailingArrow, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        style={{ transitionDuration: "var(--duration-fast)" }}
        {...props}
      >
        {children}
        {trailingArrow && <span aria-hidden>→</span>}
      </button>
    );
  }
);
Button.displayName = "Button";
