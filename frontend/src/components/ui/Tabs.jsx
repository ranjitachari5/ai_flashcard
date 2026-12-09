export function Tabs({ tabs, activeTab, onChange, className = "" }) {
  return (
    <div
      role="tablist"
      className={`inline-flex rounded-[var(--radius)] border border-border bg-bg p-0.5 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-[12px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent ${
              isActive
                ? "bg-surface text-text border border-border"
                : "text-text-muted hover:text-text border border-transparent"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={1.5} />}
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
