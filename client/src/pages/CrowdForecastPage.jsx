import { Activity, Cpu, Layers } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CrowdForecastPanel } from '../components/forecast/CrowdForecastPanel';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { PageHeader } from '../components/ui/PageHeader';
import { aiApi, venuesApi } from '../services/apiClient';

export function CrowdForecastPage() {
  const [venues, setVenues] = useState([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [modelPerf, setModelPerf] = useState(null);

  useEffect(() => {
    venuesApi
      .list({ travelTime: 20 })
      .then((res) => {
        const list = res.venues || [];
        setVenues(list);
        if (list[0]) setSelectedVenueId(list[0]._id);
      })
      .catch(() => {});

    aiApi
      .modelPerformance()
      .then((res) => setModelPerf(res.performance))
      .catch(() => {});
  }, []);

  const activeVenue = venues.find((v) => v._id === selectedVenueId);

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI-Powered Crowd Forecast"
        description="Explore hourly and weekly queue load predictions to pick the lowest-wait arrival window."
        actions={
          <select
            value={selectedVenueId}
            onChange={(e) => setSelectedVenueId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none"
          >
            {venues.map((v) => (
              <option key={v._id} value={v._id}>
                {v.name}
              </option>
            ))}
          </select>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <CrowdForecastPanel
            venueId={activeVenue?._id}
            venueCategory={activeVenue?.category || 'Hospitals'}
            activeCounters={activeVenue?.activeCounters || 3}
            avgServiceTime={
              activeVenue?.departments?.[0]?.avgServiceMinutes || 5.5
            }
          />
        </div>

        <div className="space-y-6 lg:col-span-4">
          <Card className="rounded-2xl">
            <CardHeader
              title="ML Engine Telemetry"
              description="Live model evaluation & accuracy metrics."
              action={
                <Badge variant={modelPerf?.fallback_used ? 'warning' : 'success'}>
                  {modelPerf?.fallback_used ? 'Fallback' : 'Model Active'}
                </Badge>
              }
            />
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Cpu className="h-4 w-4 text-indigo-600" />
                  Selected Regressor
                </span>
                <span className="font-semibold text-slate-900">
                  {modelPerf?.selected_model || 'Loading...'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[10px] uppercase text-slate-400">MAE</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {modelPerf?.metrics?.mae ?? '—'}m
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400">RMSE</p>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {modelPerf?.metrics?.rmse ?? '—'}m
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-slate-400">R²</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700">
                    {modelPerf?.metrics?.r2 ?? '—'}
                  </p>
                </div>
              </div>

              {modelPerf?.model_comparisons?.length ? (
                <div className="space-y-2">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Layers className="h-3.5 w-3.5 text-indigo-600" />
                    Model Benchmark Comparison
                  </p>
                  <div className="space-y-1.5">
                    {modelPerf.model_comparisons.map((m) => (
                      <div
                        key={m.model_name}
                        className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-1.5 text-xs"
                      >
                        <span className="truncate font-medium text-slate-700">
                          {m.model_name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          MAE {m.mae} | R² {m.r2}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-2 rounded-lg bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-800">
                <Activity className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
                <span>
                  {modelPerf?.is_synthetic_dataset
                    ? 'Trained on labeled synthetic + operational seed data.'
                    : 'Trained with live historical queue records.'}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
