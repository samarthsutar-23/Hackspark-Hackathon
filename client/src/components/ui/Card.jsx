export function Card({ children, className = '' }) {
  return (
    <div
      className={`animate-fade-up relative overflow-hidden rounded-xl border border-slate-200/80 bg-white/90 shadow-sm shadow-indigo-950/5 transition-all duration-300 hover:border-indigo-200 hover:shadow-lg hover:shadow-indigo-500/10 ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-400 opacity-70" />
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = '' }) {
  return (
    <div
      className={`flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 bg-gradient-to-r from-indigo-50/60 via-white to-white px-6 py-4 ${className}`}
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        {description ? (
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={`px-6 py-5 ${className}`}>{children}</div>;
}
