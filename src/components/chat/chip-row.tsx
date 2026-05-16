"use client";

type Chip = {
  label: string;
  mode: "send" | "fill";
  value: string;
};

const CHIPS: Chip[] = [
  { label: "Summarize top trends", mode: "send", value: "Summarize the top trends in the current window." },
  { label: "What's happening around …", mode: "fill", value: "What's happening around " },
  { label: "Compare how sources report on …", mode: "fill", value: "Compare how sources report on " },
  { label: "More info on top trend", mode: "send", value: "Give me more info on the top trend. Fetch the primary article if the snippet is not enough." },
];

export function ChipRow({
  onSend,
  onFill,
  disabled,
}: {
  onSend: (text: string) => void;
  onFill: (text: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {CHIPS.map((c) => (
        <button
          key={c.label}
          type="button"
          disabled={disabled}
          onClick={() => (c.mode === "send" ? onSend(c.value) : onFill(c.value))}
          className="h-7 px-2.5 rounded-full text-[12px] transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover-bg"
          style={{
            border: "0.5px solid var(--border-default)",
            background: "var(--bg-surface)",
            color: "var(--text-secondary)",
            fontWeight: 500,
          }}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
