"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Check, X } from "lucide-react";

export function SearchableSelect({
  value,
  onChange,
  options,
  placeholder,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      // Focus search shortly after open so the open animation doesn't fight us
      const t = setTimeout(() => inputRef.current?.focus(), 30);
      return () => clearTimeout(t);
    } else {
      setQuery("");
    }
  }, [open]);

  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => o.toLowerCase().includes(q))
    : options;

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className="h-8 px-2.5 rounded-md border-[0.5px] flex items-center gap-1.5 min-w-[140px] justify-between"
        style={{
          background: value ? "var(--bg-elevated)" : "var(--bg-surface)",
          borderColor: "var(--border-default)",
          color: value ? "var(--text-primary)" : "var(--text-secondary)",
          fontSize: 12,
          fontWeight: 500,
        }}
      >
        <span className="truncate">{value || placeholder}</span>
        {value ? (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onChange("");
              }
            }}
            aria-label={`Clear ${ariaLabel ?? "filter"}`}
            className="hover-text-primary"
            style={{ color: "var(--text-tertiary)", display: "inline-flex" }}
          >
            <X size={12} />
          </span>
        ) : (
          <ChevronDown size={12} style={{ color: "var(--text-tertiary)" }} />
        )}
      </button>

      {open && (
        <div
          className="absolute top-full mt-1 right-0 rounded-md border-[0.5px] overflow-hidden z-50"
          style={{
            background: "var(--bg-surface)",
            borderColor: "var(--border-default)",
            minWidth: 220,
            boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
          }}
        >
          <div
            className="px-2 py-1.5"
            style={{ borderBottom: "0.5px solid var(--border-subtle)" }}
          >
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search…"
              className="w-full h-7 px-2 rounded"
              style={{
                background: "var(--bg-base)",
                border: "0.5px solid var(--border-default)",
                color: "var(--text-primary)",
                fontSize: 12,
              }}
            />
          </div>

          <div className="max-h-[260px] overflow-y-auto py-1">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="w-full text-left px-3 h-7 flex items-center justify-between hover-bg"
              style={{
                fontSize: 12,
                color: !value ? "var(--text-primary)" : "var(--text-secondary)",
                fontWeight: !value ? 500 : 400,
              }}
            >
              <span>{placeholder}</span>
              {!value && <Check size={12} />}
            </button>

            {filtered.length === 0 ? (
              <div
                className="px-3 py-2 text-center"
                style={{ fontSize: 12, color: "var(--text-tertiary)" }}
              >
                No matches
              </div>
            ) : (
              filtered.map((o) => {
                const active = o === value;
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => {
                      onChange(o);
                      setOpen(false);
                    }}
                    className="w-full text-left px-3 h-7 flex items-center justify-between hover-bg"
                    style={{
                      fontSize: 12,
                      color: active ? "var(--text-primary)" : "var(--text-secondary)",
                      fontWeight: active ? 500 : 400,
                    }}
                  >
                    <span className="truncate">{o}</span>
                    {active && <Check size={12} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
