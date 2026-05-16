import { cn } from "@/lib/utils";

export type KpiTone = "neutral" | "danger" | "warning" | "info" | "success";

export interface KpiItem {
  label: string;
  value: string | number;
  tone?: KpiTone;
  strip?: boolean;
}

const toneText: Record<KpiTone, string> = {
  neutral: "var(--text-secondary)",
  danger: "var(--accent-danger)",
  warning: "var(--accent-warning)",
  info: "var(--accent-info)",
  success: "var(--accent-success)",
};

const toneValue: Record<KpiTone, string> = {
  neutral: "var(--text-primary)",
  danger: "var(--accent-danger)",
  warning: "var(--accent-warning)",
  info: "var(--accent-info)",
  success: "var(--accent-success)",
};

const toneStrip: Record<KpiTone, string> = {
  neutral: "var(--text-primary)",
  danger: "var(--accent-danger)",
  warning: "var(--accent-warning)",
  info: "var(--accent-info)",
  success: "var(--accent-success)",
};

function KpiTile({ label, value, tone = "neutral", strip }: KpiItem) {
  return (
    <div
      className="relative overflow-hidden p-4 border-[0.5px]"
      style={{
        background: "var(--bg-surface)",
        borderColor: "var(--border-default)",
      }}
    >
      {strip && (
        <div
          className="absolute right-0 top-0 h-full w-1"
          style={{ background: toneStrip[tone] }}
        />
      )}
      <p className="font-label-caps mb-1" style={{ color: toneText[tone] }}>
        {label}
      </p>
      <p
        className="font-data-lg"
        style={{ color: toneValue[tone], fontSize: 24, lineHeight: "32px" }}
      >
        {value}
      </p>
    </div>
  );
}

export function KpiStrip({
  items,
  className,
}: {
  items: KpiItem[];
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-4", className)}>
      {items.map((item, i) => (
        <KpiTile key={i} {...item} />
      ))}
    </div>
  );
}
