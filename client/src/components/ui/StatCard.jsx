import { useEffect, useState } from 'react';
import { Card } from './Card';

// Animates the first number found in the value (e.g. "12m", "3/5", 40)
function useCountUp(value, duration = 800) {
  const text = String(value ?? '');
  const match = text.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const target = match ? parseFloat(match[1]) : null;
  const decimals = match && match[1].includes('.') ? match[1].split('.')[1].length : 0;
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (target === null) return undefined;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / duration, 1);
      setCurrent(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  if (target === null) return text;
  return `${current.toFixed(decimals)}${match[2]}`;
}

export function StatCard({ label, value, hint, icon: Icon, badge }) {
  const display = useCountUp(value);
  return (
    <Card className="group p-5">
      <div className="pattern-dots mask-fade-b pointer-events-none absolute inset-0 opacity-40" />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 truncate text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {display}
          </p>
        </div>
        {Icon ? (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/30 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>
      {hint || badge ? (
        <div className="relative mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{hint}</span>
          {badge}
        </div>
      ) : null}
    </Card>
  );
}
