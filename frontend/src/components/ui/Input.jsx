export function FieldLabel({ children, htmlFor, className = "" }) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-[12px] font-medium text-text-muted ${className}`}
    >
      {children}
    </label>
  );
}

const baseFieldClass =
  "block w-full rounded-[var(--radius)] border border-border bg-bg px-3 text-[13px] text-text placeholder:text-text-subtle transition-colors duration-150 focus:border-accent focus:outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50";

export function Input({ className = "", ...props }) {
  return <input className={`h-9 ${baseFieldClass} ${className}`} {...props} />;
}

export function Textarea({ className = "", rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      className={`py-2 leading-5 ${baseFieldClass} ${className}`}
      {...props}
    />
  );
}
