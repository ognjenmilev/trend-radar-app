"use client";

import { forwardRef, useImperativeHandle, useRef } from "react";
import { Send, Loader2 } from "lucide-react";
import { Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export interface MessageInputHandle {
  focus: () => void;
  setValue: (value: string) => void;
  insert: (value: string) => void;
}

export const MessageInput = forwardRef<
  MessageInputHandle,
  {
    value: string;
    onChange: (v: string) => void;
    onSend: () => void;
    disabled?: boolean;
    streaming?: boolean;
  }
>(function MessageInput({ value, onChange, onSend, disabled, streaming }, ref) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus(),
    setValue: (v: string) => {
      onChange(v);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.selectionStart = el.selectionEnd = v.length;
        }
      });
    },
    insert: (v: string) => {
      onChange(v);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          el.selectionStart = el.selectionEnd = v.length;
        }
      });
    },
  }));

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim().length > 0) onSend();
    }
  }

  return (
    <div className="flex items-end gap-2">
      <Textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask about the news…  (Enter to send, Shift+Enter for newline)"
        rows={2}
        className="flex-1 min-h-[44px] max-h-[180px]"
        disabled={disabled}
      />
      <Button
        type="button"
        size="sm"
        onClick={onSend}
        disabled={disabled || value.trim().length === 0}
        className="h-[44px] px-3"
      >
        {streaming ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
      </Button>
    </div>
  );
});
