"use client";

import * as SwitchPrimitive from "@radix-ui/react-switch";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Switch = forwardRef<
  React.ElementRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border-[0.5px] border-[var(--border-default)] transition-colors data-[state=checked]:bg-[var(--accent-success)] data-[state=unchecked]:bg-[var(--bg-surface)] focus-visible:outline-none",
      className
    )}
    style={{ transitionDuration: "var(--duration-base)" }}
    {...props}
  >
    <SwitchPrimitive.Thumb
      className="pointer-events-none block h-4 w-4 rounded-full bg-[var(--text-primary)] transition-transform data-[state=checked]:translate-x-[18px] data-[state=unchecked]:translate-x-[2px]"
      style={{ transitionDuration: "var(--duration-base)" }}
    />
  </SwitchPrimitive.Root>
));
Switch.displayName = "Switch";
