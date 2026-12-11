import { Card } from './Card';

export function StatCard({ label, value, hint, icon: Icon, badge }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 truncate text-2xl font-semibold text-slate-900">
            {value}
          </p>
        </div>
        {Icon ? (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {hint || badge ? (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{hint}</span>
          {badge}
        </div>
      ) : null}
    </Card>
  );
}
