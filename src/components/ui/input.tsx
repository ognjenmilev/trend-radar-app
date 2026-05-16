"use client";

import { forwardRef } from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  mono?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, mono, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "h-8 w-full border-[0.5px] bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-primary)] text-[13px] px-2.5 outline-none transition-colors placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--border-focus)]",
        mono && "tabular",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "w-full border-[0.5px] bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-primary)] text-[13px] px-2.5 py-2 outline-none transition-colors placeholder:text-[var(--text-tertiary)] focus-visible:border-[var(--border-focus)] resize-none",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

export interface SearchInputProps extends InputProps {}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  ({ className, ...props }, ref) => (
    <div className="relative w-full">
      <Search
        size={13}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
        style={{ color: "var(--text-tertiary)" }}
      />
      <Input ref={ref} className={cn("pl-8", className)} {...props} />
    </div>
  )
);
SearchInput.displayName = "SearchInput";
