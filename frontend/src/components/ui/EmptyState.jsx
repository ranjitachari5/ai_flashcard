export function EmptyState({ icon: Icon, title, description, action, className = "" }) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-[var(--radius)] border border-dashed border-border bg-surface/50 px-4 py-12 text-center ${className}`}
    >
      {Icon && (
        <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-[var(--radius)] border border-border bg-surface-subtle text-text-muted">
          <Icon className="h-4 w-4" strokeWidth={1.5} />
        </div>
      )}
      <p className="text-[13px] font-medium text-text">{title}</p>
      {description && (
        <p className="mt-1 max-w-xs text-[12px] leading-4 text-text-muted">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
