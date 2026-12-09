export function Skeleton({ className = "" }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius)] bg-surface-subtle ${className}`}
      aria-hidden="true"
    />
  );
}
