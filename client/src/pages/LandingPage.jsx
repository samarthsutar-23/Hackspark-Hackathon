import {
  Building2,
  Clock,
  GraduationCap,
  Landmark,
  LayoutGrid,
  MapPin,
  Search,
  Sparkles,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import { Button } from '../components/ui/Button';
import { SpotlightCard } from '../components/ui/SpotlightCard';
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

const CHIP_ICONS = {
  All: LayoutGrid,
  Hospitals: Stethoscope,
  Banks: Landmark,
  Restaurants: Utensils,
  'College Offices': GraduationCap,
};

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

function getTone(minutes) {
  if (minutes <= 9) return { color: '#10b981', bar: 'from-emerald-400 to-emerald-600' };
  if (minutes <= 18) return { color: '#f59e0b', bar: 'from-amber-400 to-orange-500' };
  return { color: '#ef4444', bar: 'from-rose-400 to-red-600' };
}

// Circular gauge: fills up to 30 min
function WaitGauge({ minutes, color }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const pct = Math.min(minutes / 30, 1);
  return (
    <div className="relative h-14 w-14 shrink-0">
      <svg viewBox="0 0 50 50" className="h-14 w-14 -rotate-90">
        <circle cx="25" cy="25" r={r} fill="none" stroke="#e2e8f0" strokeWidth="5" />
        <circle
          cx="25" cy="25" r={r} fill="none" stroke={color} strokeWidth="5"
          strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center text-[13px] font-bold leading-none text-slate-900">
        {minutes}
        <span className="text-[8px] font-medium text-slate-400">min</span>
      </span>
    </div>
  );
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
      <section className="animate-fade-up relative mx-auto max-w-4xl pt-4 text-center">
        <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3.5 py-1 text-xs font-semibold text-indigo-700 shadow-sm">
          <Sparkles className="h-3.5 w-3.5" />
          AI-powered queue prediction
        </div>
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
          Skip the Wait. <span className="text-gradient">Arrive Right on Time.</span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-base text-slate-600 sm:text-lg">
          AI-powered arrival-time queue predictions for hospitals, banks,
          restaurants &amp; campus offices.
        </p>

        {/* Prominent Search Bar */}
        <div className="mx-auto mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white p-2 shadow-xl shadow-indigo-500/10 ring-0 transition-shadow focus-within:shadow-2xl focus-within:shadow-indigo-500/20 focus-within:ring-2 focus-within:ring-indigo-300 sm:flex-row sm:items-center sm:rounded-full sm:px-3 sm:py-2">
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
            const ChipIcon = CHIP_ICONS[cat] || LayoutGrid;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-200 active:scale-95 ${
                  active
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30 scale-105'
                    : 'border border-slate-200 bg-white text-slate-600 hover:-translate-y-0.5 hover:border-indigo-300 hover:text-indigo-700'
                }`}
              >
                <ChipIcon className="h-3.5 w-3.5" />
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Venue Discovery Cards */}
      <section>
        {!loading && venues.length > 0 ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-2 font-medium text-slate-700">
              <span className="relative flex h-2 w-2">
                <span
                  className="absolute inset-0 rounded-full bg-emerald-500"
                  style={{ animation: 'ping-ring 1.6s ease-out infinite' }}
                />
                <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              {venues.length} venue{venues.length === 1 ? '' : 's'} with live predictions
            </span>
            <span>Hover a card to explore</span>
          </div>
        ) : null}
        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="shimmer h-64 rounded-2xl border border-indigo-100"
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
            {venues.map((venue, index) => {
              const Icon = CATEGORY_ICONS[venue.category] || Building2;
              const predStyle = getPredictionBadgeStyle(
                venue.predictedAtArrivalMinutes
              );
              const tone = getTone(venue.predictedAtArrivalMinutes);

              return (
                <SpotlightCard
                  as="article"
                  key={venue._id}
                  style={{ '--i': index }}
                  className="animate-fade-up stagger hover-lift group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm"
                >
                  <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${tone.bar}`} />
                  <div className="pattern-dots pointer-events-none absolute -right-8 -top-8 h-32 w-32 opacity-50 [mask-image:radial-gradient(circle,#000,transparent_70%)]" />
                  <div className="space-y-4">
                    {/* Card Header */}
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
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
                      <WaitGauge
                        minutes={venue.predictedAtArrivalMinutes}
                        color={tone.color}
                      />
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
                    <div className="grid grid-cols-2 items-center gap-3 rounded-xl border border-slate-100 bg-gradient-to-br from-slate-50 to-indigo-50/50 p-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-800">
                          {venue.activeCounters}/{venue.totalCounters} Counters
                          Open
                        </p>
                        <div className="flex gap-1" aria-hidden>
                          {Array.from({
                            length: Math.min(venue.totalCounters || 0, 10),
                          }).map((_, n) => (
                            <span
                              key={n}
                              className={`h-1.5 w-4 rounded-full transition-colors ${
                                n < venue.activeCounters
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-200'
                              }`}
                            />
                          ))}
                        </div>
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
                          <AreaChart data={venue.crowdTrend || []}>
                            <defs>
                              <linearGradient id={`g-${venue._id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={tone.color} stopOpacity={0.45} />
                                <stop offset="100%" stopColor={tone.color} stopOpacity={0} />
                              </linearGradient>
                            </defs>
                            <Area
                              type="monotone"
                              dataKey="wait"
                              stroke={tone.color}
                              strokeWidth={2}
                              fill={`url(#g-${venue._id})`}
                              dot={false}
                              isAnimationActive
                            />
                          </AreaChart>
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
                </SpotlightCard>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
