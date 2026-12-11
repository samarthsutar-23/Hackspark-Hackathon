import { Calendar, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { aiApi } from '../../services/apiClient';

const BAR_COLORS = {
  Low: '#10b981',
  Moderate: '#f59e0b',
  Peak: '#ef4444',
};

export function CrowdForecastPanel({
  venueId,
  venueCategory = 'Hospitals',
  activeCounters = 3,
  avgServiceTime = 5.5,
}) {
  const [range, setRange] = useState('today');
  const [targetDate, setTargetDate] = useState('');
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadForecast = useCallback(async () => {
    setLoading(true);
    try {
      const res = await aiApi.crowdForecast({
        venueId,
        venueCategory,
        activeCounters,
        avgServiceTime,
        range: targetDate ? 'custom' : range,
        targetDate: targetDate || undefined,
      });
      setForecast(res);
    } catch {
      setForecast(null);
    } finally {
      setLoading(false);
    }
  }, [venueId, venueCategory, activeCounters, avgServiceTime, range, targetDate]);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  const hourlyData = forecast?.hourly_forecast || [];
  const weeklyData = forecast?.weekly_forecast || [];
  const bestWindow = forecast?.best_time_to_visit;

  return (
    <div className="animate-fade-up relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm shadow-indigo-950/5"><div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Hourly Crowd Forecast
          </h3>
          <p className="text-xs text-slate-500">
            Best Time to Visit Recommendations
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-medium">
            {[
              { id: 'today', label: 'Today' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'weekly', label: 'Weekly' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setTargetDate('');
                  setRange(tab.id);
                }}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  !targetDate && range === tab.id
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="bg-transparent text-xs text-slate-700 focus:outline-none"
            />
          </label>
        </div>
      </div>

      {bestWindow && range !== 'weekly' ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 relative overflow-hidden rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-3 text-xs font-semibold text-white shadow-md shadow-emerald-500/25"><span className="pattern-diagonal pointer-events-none absolute inset-0" />
          <span className="relative flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Least Crowded Window: {bestWindow.label}
          </span>
          <span className="relative">Est. {bestWindow.expected_wait_minutes} min wait</span>
        </div>
      ) : null}

      <div className="mt-5 h-56 w-full">
        {loading ? (
          <div className="shimmer h-full w-full rounded-xl" />
        ) : range === 'weekly' && !targetDate ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={weeklyData}
              margin={{ top: 18, right: 8, left: -18, bottom: 0 }}
            >
              <XAxis
                dataKey="dayLabel"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <Tooltip
                cursor={{ fill: "rgba(99,102,241,0.08)" }}
                formatter={(val) => [`${val} min avg wait`, 'Expected Wait']}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="avgWaitMinutes" radius={[10, 10, 4, 4]} maxBarSize={32} background={{ fill: '#f1f5f9', radius: 10 }}>
                <LabelList
                  dataKey="avgWaitMinutes"
                  position="top"
                  formatter={(v) => `${v}m`}
                  style={{ fontSize: 11, fill: '#475569', fontWeight: 600 }}
                />
                {weeklyData.map((entry) => (
                  <Cell
                    key={entry.date}
                    fill={BAR_COLORS[entry.crowdLevel] || '#6366f1'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={hourlyData}
              margin={{ top: 18, right: 6, left: -20, bottom: 0 }}
            >
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 10, fill: '#64748b' }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 11, fill: '#94a3b8' }}
              />
              <Tooltip
                formatter={(val, _name, props) => [
                  `${val} min wait (${props.payload.predicted_queue_size} in queue)`,
                  props.payload.crowd_level,
                ]}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#e2e8f0',
                  fontSize: '12px',
                }}
              />
              <Bar
                dataKey="expected_wait_minutes"
                radius={[10, 10, 4, 4]}
                maxBarSize={24}
                background={{ fill: '#f1f5f9', radius: 10 }}
              >
                <LabelList
                  dataKey="expected_wait_minutes"
                  position="top"
                  formatter={(v) => `${v}m`}
                  style={{ fontSize: 10, fill: '#475569', fontWeight: 600 }}
                />
                {hourlyData.map((entry) => (
                  <Cell
                    key={entry.hour}
                    fill={BAR_COLORS[entry.crowd_level] || '#6366f1'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
          Low (&le;10m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
          Moderate (11-20m)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
          Peak (&gt;20m)
        </span>
      </div>
    </div>
  );
}
