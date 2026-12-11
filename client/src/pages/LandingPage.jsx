import {
  Building2,
  Clock,
  GraduationCap,
  Landmark,
  MapPin,
  Search,
  Sparkles,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Line, LineChart, ResponsiveContainer } from 'recharts';
import { Button } from '../components/ui/Button';
import { venuesApi } from '../services/apiClient';
import { socket } from '../services/socketClient';

const CATEGORIES = [
  'All',
  'Hospitals',
  'Banks',
  'Restaurants',
  'College Offices',
];

const TRAVEL_OPTIONS = [10, 15, 20, 25, 30, 45];

const CATEGORY_ICONS = {
  Hospitals: Stethoscope,
  Banks: Landmark,
  Restaurants: Utensils,
  'College Offices': GraduationCap,
  Government: Building2,
};

function getPredictionBadgeStyle(minutes) {
  if (minutes <= 9) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (minutes <= 18) {
    return 'bg-amber-50 text-amber-700 border-amber-200';
  }
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export function LandingPage() {
  const { openBooking } = useOutletContext();
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('All');
  const [travelTime, setTravelTime] = useState(25);

  const loadVenues = useCallback(async () => {
    setLoading(true);
    try {
      const res = await venuesApi.list({
        search: search || undefined,
        city: city || undefined,
        category,
        travelTime,
      });
      setVenues(res.venues || []);
    } catch {
      setVenues([]);
    } finally {
      setLoading(false);
    }
  }, [search, city, category, travelTime]);

  useEffect(() => {
    const timer = setTimeout(loadVenues, 180);
    return () => clearTimeout(timer);
  }, [loadVenues]);

  useEffect(() => {
    const handleSummaryUpdate = () => loadVenues();
    socket.on('venue:summary_updated', handleSummaryUpdate);
    return () => {
      socket.off('venue:summary_updated', handleSummaryUpdate);
    };
  }, [loadVenues]);

  return (
    <div className="space-y-10 pb-8">
      {/* Hero Section */}
      <section className="mx-auto max-w-4xl pt-4 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
          Skip the Wait. Arrive Right on Time.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
          AI-powered arrival-time queue predictions for hospitals, banks,
          restaurants &amp; campus offices.
        </p>

        {/* Prominent Search Bar */}
        <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-lg shadow-indigo-950/5 sm:flex-row sm:items-center sm:rounded-full sm:px-3 sm:py-2">
          <div className="flex flex-1 items-center gap-2.5 px-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search City Hospital, Metro Bank, Campus Office..."
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 border-t border-slate-100 pt-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-3">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Location..."
              className="w-24 bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700 sm:rounded-full">
            <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
            <select
              value={travelTime}
              onChange={(e) => setTravelTime(Number(e.target.value))}
              aria-label="Expected travel time"
              className="cursor-pointer bg-transparent font-medium text-indigo-800 focus:outline-none"
            >
              {TRAVEL_OPTIONS.map((mins) => (
                <option key={mins} value={mins}>
                  Reaching in {mins} mins
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Filters */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-700'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Venue Discovery Cards */}
      <section>
        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white/80 p-6"
              />
            ))}
          </div>
        ) : venues.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center">
            <p className="text-sm font-semibold text-slate-800">
              No matching venues found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or switching category filters.
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {venues.map((venue) => {
              const Icon = CATEGORY_ICONS[venue.category] || Building2;
              const predStyle = getPredictionBadgeStyle(
                venue.predictedAtArrivalMinutes
              );

              return (
                <article
                  key={venue._id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                >
                  <div className="space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-semibold leading-snug text-slate-900">
                            {venue.name}
                          </h2>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <span className="text-xs text-slate-500">
                            {venue.category} &bull; {venue.city}
                          </span>
                          {venue.aiRecommendedNow ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                              <Sparkles className="h-2.5 w-2.5" />
                              AI Recommended Now
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Current Wait vs Predicted Wait at Arrival */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span>Current Wait (if onsite now):</span>
                        <span className="font-medium text-slate-600 line-through">
                          {venue.currentWaitMinutes} min
                        </span>
                      </div>

                      <div
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${predStyle}`}
                      >
                        <span>
                          Predicted at Arrival ({travelTime}m):{' '}
                          {venue.predictedAtArrivalMinutes} min wait
                        </span>
                      </div>
                    </div>

                    {/* Counters + Sparkline + Best Time */}
                    <div className="grid grid-cols-2 items-center gap-3 rounded-xl bg-slate-50/80 p-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800">
                          {venue.activeCounters}/{venue.totalCounters} Counters
                          Open
                        </p>
                        {venue.bestTimeToVisit ? (
                          <p className="text-[11px] text-slate-500">
                            Best Visit:{' '}
                            <span className="font-semibold text-emerald-700">
                              {venue.bestTimeToVisit.label}
                            </span>
                          </p>
                        ) : null}
                      </div>

                      <div className="h-12 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={venue.crowdTrend || []}>
                            <Line
                              type="monotone"
                              dataKey="wait"
                              stroke={
                                venue.predictedAtArrivalMinutes <= 9
                                  ? '#10b981'
                                  : venue.predictedAtArrivalMinutes <= 18
                                    ? '#f59e0b'
                                    : '#ef4444'
                              }
                              strokeWidth={2}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  <Button
                    className="mt-5 w-full"
                    onClick={() => openBooking(venue)}
                  >
                    Book Virtual Token
                  </Button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
