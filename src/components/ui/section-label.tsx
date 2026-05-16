import { cn } from "@/lib/utils";

export function SectionLabel({
  className,
  count,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { count?: number }) {
  return (
    <div
      className={cn("tabular flex items-baseline gap-2 mb-3.5", className)}
      style={{
        fontSize: 11,
        fontWeight: 500,
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        color: "var(--text-tertiary)",
      }}
      {...props}
    >
      <span>{children}</span>
      {count !== undefined && (
        <span className="tabular" style={{ fontSize: 11, color: "var(--text-tertiary)" }}>
          {count}
        </span>
      )}
    </div>
  );
}
