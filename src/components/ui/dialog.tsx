"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/60 backdrop-blur-[4px] data-[state=open]:animate-in data-[state=closed]:animate-out",
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = "DialogOverlay";

export interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  size?: "sm" | "md" | "lg";
}

export const DialogContent = forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(({ className, children, size = "md", ...props }, ref) => {
  const widths = { sm: "max-w-[360px]", md: "max-w-[480px]", lg: "max-w-[640px]" };
  return (
    <DialogPrimitive.Portal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full",
          widths[size],
          "bg-[var(--bg-elevated)] border-[0.5px] border-[var(--border-default)] rounded-[12px] p-6",
          className
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
});
DialogContent.displayName = "DialogContent";

export function DialogHeader({
  title,
  onClose,
}: {
  title: string;
  onClose?: () => void;
}) {
  return (
    <div className="flex items-center justify-between mb-4">
      <DialogPrimitive.Title
        style={{ fontSize: 16, fontWeight: 500, color: "var(--text-primary)" }}
      >
        {title}
      </DialogPrimitive.Title>
      <DialogPrimitive.Close
        onClick={onClose}
        className="h-7 w-7 flex items-center justify-center hover-bg hover-text-primary transition-colors"
        style={{ color: "var(--text-secondary)" }}
        aria-label="Close"
      >
        <X size={14} />
      </DialogPrimitive.Close>
    </div>
  );
}

export function DialogFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex items-center justify-end gap-2 mt-6", className)}>{children}</div>;
}

export function DialogDescription({ children }: { children: React.ReactNode }) {
  return (
    <DialogPrimitive.Description
      style={{ fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.45 }}
    >
      {children}
    </DialogPrimitive.Description>
  );
}
