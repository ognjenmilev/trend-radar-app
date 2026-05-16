export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="mb-6">
      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 md:gap-6 pb-4">
        <div className="flex-1 min-w-0">
          <h1
            style={{
              fontSize: 22,
              fontWeight: 500,
              color: "var(--text-primary)",
              letterSpacing: "-0.01em",
              lineHeight: 1.2,
            }}
          >
            {title}
          </h1>
          {subtitle && (
            <p
              style={{
                fontSize: 14,
                color: "var(--text-secondary)",
                marginTop: 4,
                lineHeight: 1.45,
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
        {action && (
          <div className="md:shrink-0 md:pt-1 flex items-center gap-2 flex-wrap">
            {action}
          </div>
        )}
      </div>
      <div style={{ height: "0.5px", background: "var(--border-subtle)" }} />
    </header>
  );
}
