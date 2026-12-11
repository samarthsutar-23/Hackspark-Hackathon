export function PageHeader({ title, description, actions }) {
  return (
    <div className="animate-fade-up relative rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 px-6 py-6 text-white shadow-lg shadow-indigo-500/20 sm:flex sm:items-center sm:justify-between sm:gap-4">
      {/* decorations live in their own clipped layer so dropdowns can overflow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div className="pattern-diagonal absolute inset-0" />
        <div className="absolute -right-10 -top-16 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
      </div>
      <div className="relative">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-indigo-100">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="relative z-10 mt-4 flex items-center gap-3 sm:mt-0 [&_input]:text-slate-900 [&_select]:text-slate-900">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
