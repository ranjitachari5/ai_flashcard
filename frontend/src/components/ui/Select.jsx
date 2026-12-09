import { ChevronDown } from "lucide-react";

export function Select({ className = "", children, ...props }) {
  return (
    <div className="relative">
      <select
        className={`h-9 w-full appearance-none rounded-[var(--radius)] border border-border bg-bg pr-8 pl-3 text-[13px] text-text transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-subtle"
        strokeWidth={1.5}
      />
    </div>
  );
}
