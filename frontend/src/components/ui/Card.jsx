export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`rounded-[var(--radius)] border border-border bg-surface ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
