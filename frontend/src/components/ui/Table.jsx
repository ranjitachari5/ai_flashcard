export function Table({ children, className = "" }) {
  return (
    <div className={`overflow-x-auto rounded-[var(--radius)] border border-border bg-surface ${className}`}>
      <table className="w-full border-collapse text-left text-[13px]">{children}</table>
    </div>
  );
}

export function TableHead({ children }) {
  return (
    <thead className="border-b border-border bg-surface-subtle text-[11px] font-medium uppercase tracking-wider text-text-subtle">
      {children}
    </thead>
  );
}

export function TableBody({ children }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function TableRow({ children, className = "", ...props }) {
  return (
    <tr
      className={`h-11 transition-colors duration-150 hover:bg-surface-subtle/60 ${className}`}
      {...props}
    >
      {children}
    </tr>
  );
}

export function TableHeaderCell({ children, className = "" }) {
  return <th className={`px-4 py-2.5 font-medium ${className}`}>{children}</th>;
}

export function TableCell({ children, className = "" }) {
  return <td className={`px-4 py-2.5 align-middle ${className}`}>{children}</td>;
}
