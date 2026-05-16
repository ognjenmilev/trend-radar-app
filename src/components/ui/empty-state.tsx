import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center text-center py-16 gap-3">
      {Icon && <Icon size={32} style={{ color: "var(--text-tertiary)" }} />}
      <div style={{ fontSize: 14, fontWeight: 500, color: "var(--text-primary)" }}>{title}</div>
      {description && (
        <div
          style={{
            fontSize: 13,
            color: "var(--text-secondary)",
            maxWidth: 320,
            lineHeight: 1.45,
          }}
        >
          {description}
        </div>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
