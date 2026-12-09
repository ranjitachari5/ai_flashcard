import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-accent text-accent-fg border border-transparent hover:bg-accent-hover",
  secondary:
    "bg-surface text-text border border-border hover:bg-surface-subtle hover:border-border-strong",
  ghost:
    "bg-transparent text-text-muted border border-transparent hover:bg-surface-subtle hover:text-text",
  danger:
    "bg-danger-subtle text-danger border border-danger/30 hover:bg-danger/20",
};

const SIZES = {
  sm: "h-8 px-2.5 text-[12px] gap-1.5",
  md: "h-9 px-3.5 text-[13px] gap-2",
  icon: "h-8 w-8 p-0 justify-center",
};

export function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex cursor-pointer items-center justify-center rounded-[var(--radius)] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />}
      {children}
    </button>
  );
}
