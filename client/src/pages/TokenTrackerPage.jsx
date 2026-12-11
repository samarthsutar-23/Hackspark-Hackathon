import {
  AlertCircle,
  Check,
  Clock,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { CrowdForecastPanel } from '../components/forecast/CrowdForecastPanel';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { aiApi, tokensApi } from '../services/apiClient';
import { socket } from '../services/socketClient';

function formatClockTime(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function CircularWaitGauge({ minutes }) {
  const maxRef = 35;
  const clamped = Math.min(maxRef, Math.max(0, minutes || 0));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0.08, 1 - clamped / maxRef);
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
      <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="7"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="url(#waitGradient)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
        />
        <defs>
          <linearGradient id="waitGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10b981" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-lg font-bold text-slate-900">
        {minutes}m
      </span>
    </div>
  );
}

export function TokenTrackerPage() {
  const { tokenId } = useParams();
  const navigate = useNavigate();
  const { openBooking } = useOutletContext();

  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lookupInput, setLookupInput] = useState('');
  const [simTravelTime, setSimTravelTime] = useState(20);
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const loadToken = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      let loaded = null;
      if (tokenId) {
        const res = await tokensApi.getById(tokenId);
        loaded = res.token;
      } else {
        const res = await tokensApi.myTokens();
        const active =
          (res.tokens || []).find((t) =>
            ['Booked', 'Waiting', 'Approaching', 'Called', 'In Service'].includes(
              t.status
            )
          ) || res.tokens?.[0];
        loaded = active || null;
      }
      setToken(loaded);
      if (loaded) {
        setSimTravelTime(loaded.travelTimeMinutes || 20);
        setSimResult(loaded.arrivalRecommendation || null);
      }
    } catch (err) {
      setError(err.message);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, [tokenId]);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  useEffect(() => {
    if (!token?._id) return undefined;
    socket.emit('subscribe:token', token._id);
    if (token.venueId) socket.emit('subscribe:venue', token.venueId);

    const handleTokenUpdate = (updated) => {
      if (updated._id === token._id) {
        setToken(updated);
        if (updated.arrivalRecommendation) {
          setSimResult(updated.arrivalRecommendation);
        }
      }
    };
    const handleQueueUpdate = () => loadToken();

    socket.on('token:updated', handleTokenUpdate);
    socket.on('queue:updated', handleQueueUpdate);

    return () => {
      socket.emit('unsubscribe:token', token._id);
      if (token.venueId) socket.emit('unsubscribe:venue', token.venueId);
      socket.off('token:updated', handleTokenUpdate);
      socket.off('queue:updated', handleQueueUpdate);
    };
  }, [token?._id, token?.venueId, loadToken]);

  const runArrivalSimulation = async (minutes) => {
    setSimTravelTime(minutes);
    if (!token) return;
    setSimLoading(true);
    try {
      const res = await aiApi.arrivalRecommendation({
        tokenId: token._id,
        travel_time_minutes: minutes,
        simulation_mode: 'existing_token',
      });
      setSimResult(res);
    } catch {
      // Keep prior value if transient failure
    } finally {
      setSimLoading(false);
    }
  };

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    try {
      const res = await tokensApi.lookup(lookupInput.trim());
      if (res.token?._id) {
        navigate(`/tracker/${res.token._id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReschedule = async () => {
    if (!token) return;
    try {
      const res = await tokensApi.reschedule(token._id, {
        travelTimeMinutes: simTravelTime,
      });
      setToken(res.token);
      setActionMsg('Token rescheduled further down the queue.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async () => {
    if (!token) return;
    try {
      const res = await tokensApi.cancel(token._id);
      setToken(res.token);
      setActionMsg('Token cancelled.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="h-[540px] animate-pulse rounded-2xl bg-white/80 lg:col-span-7" />
        <div className="h-[540px] animate-pulse rounded-2xl bg-white/80 lg:col-span-5" />
      </div>
    );
  }

  if (!token) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold text-slate-900">
          No Active Virtual Token Selected
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          {error ||
            'Book a new virtual token or look up an existing token number like #A-042.'}
        </p>

        <form onSubmit={handleLookup} className="mt-5 flex gap-2">
          <input
            type="text"
            value={lookupInput}
            onChange={(e) => setLookupInput(e.target.value)}
            placeholder="Enter token # (e.g. #A-042)"
            className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          <Button type="submit" variant="secondary">
            <Search className="h-4 w-4" />
            Lookup
          </Button>
        </form>

        <div className="mt-5">
          <Button onClick={() => openBooking(null)}>Book Virtual Token</Button>
        </div>
      </div>
    );
  }

  const arrival = simResult || token.arrivalRecommendation || {};
  const leaveIn = arrival.leave_in_minutes ?? 5;
  const activeStage = (() => {
    if (['Called', 'In Service', 'Completed'].includes(token.status)) return 4;
    if (token.status === 'Approaching' || leaveIn <= 5) return 3;
    return 2;
  })();

  const stages = [
    {
      step: 1,
      title: 'Booked',
      sub: formatClockTime(token.bookedAt),
    },
    {
      step: 2,
      title: 'In Queue',
      sub: 'Synced',
    },
    {
      step: 3,
      title: 'Leave Now',
      sub: token.status === 'Approaching' ? 'Approaching' : 'Ready check',
    },
    {
      step: 4,
      title: 'Your Turn',
      sub: `~${formatClockTime(token.predictedTurnTime)}`,
    },
  ];

  const statusBadgeVariant =
    token.status === 'Called' || token.status === 'In Service'
      ? 'success'
      : token.status === 'Approaching'
        ? 'warning'
        : token.status === 'Cancelled' || token.status === 'No Show'
          ? 'danger'
          : 'brand';

  return (
    <div className="space-y-6">
      {/* Top Meta Breadcrumb & Title */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">Active Booking</span>
            <span>&bull;</span>
            <span>{token.department?.name || 'Service Queue'}</span>
            <span>&bull;</span>
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <MapPin className="h-3.5 w-3.5" />
              {token.venue?.distanceKm || 2.4} km away (~
              {token.travelTimeMinutes || 18} min drive)
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Live Virtual Token Tracker &amp; AI Crowd Forecast
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <form onSubmit={handleLookup} className="flex items-center gap-1.5">
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Track #A-042"
              className="w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
            />
            <Button type="submit" size="sm" variant="secondary">
              Go
            </Button>
          </form>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Smart Turn Alert: On
          </span>
        </div>
      </div>

      {actionMsg ? (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-medium text-indigo-800">
          {actionMsg}
        </div>
      ) : null}

      {/* Two-Column Dashboard Layout */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Token Tracking */}
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm lg:col-span-7">
          {/* Venue Header */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Stethoscope className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {token.venue?.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {token.counter?.name || 'Auto-assigned Counter'} &bull;{' '}
                  {token.department?.name}
                  {token.counter?.assignedEmployeeName
                    ? ` • ${token.counter.assignedEmployeeName}`
                    : ''}
                </p>
              </div>
            </div>

            <Badge variant={statusBadgeVariant}>
              {token.status === 'Approaching'
                ? 'Turn Approaching Soon'
                : token.status}
            </Badge>
          </div>

          {/* Digital Token & QR Code Card */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-sky-50/50 to-emerald-50/60 p-5 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                Digital Virtual Token
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-3xl font-bold tracking-tight text-slate-900">
                  Token {token.tokenNumber}
                </span>
                <Badge variant="neutral">{token.queueType} Queue</Badge>
              </div>
              <p className="text-xs text-slate-500">
                Booked at {formatClockTime(token.bookedAt)} &bull;{' '}
                {token.activeCountersCount || 1} active counter(s) &bull; Party
                of {token.partySize || 1}
              </p>
            </div>

            <div className="flex flex-col items-center self-start rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs sm:self-center">
              <QRCodeSVG
                value={token.qrPayload || token.tokenNumber}
                size={84}
              />
              <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-slate-500">
                <QrCode className="h-3 w-3" /> Check-in QR
              </span>
            </div>
          </div>

          {/* AI Predicted Wait & People Ahead */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
              <CircularWaitGauge minutes={token.estimatedWaitMinutes} />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  AI Predicted Wait
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Est. turn at {formatClockTime(token.predictedTurnTime)}
                </p>
                <p className="mt-1.5 text-xs font-semibold text-emerald-700">
                  {token.predictionConfidence
                    ? `${token.predictionConfidence}% confidence`
                    : 'ML Active'}
                  {token.predictionMae ? ` (MAE ±${token.predictionMae}m)` : ''}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-bold text-slate-900">
                  {token.peopleAhead ?? 0}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <Sparkles className="h-3 w-3" />
                  ~{token.department?.avgServiceMinutes || 5}m/user
                </span>
              </div>
              <p className="mt-0.5 text-xs font-medium text-slate-600">
                People Ahead of You
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                {(token.tokensAhead || []).slice(-4).map((ahead) => (
                  <span
                    key={ahead.tokenNumber}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                  >
                    {ahead.tokenNumber}
                  </span>
                ))}
                <span className="rounded-md bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                  You ({token.tokenNumber})
                </span>
              </div>
            </div>
          </div>

          {/* 4-Stage Token Progress Timeline */}
          <div className="px-2 py-3">
            <div className="relative flex items-start justify-between">
              <div className="absolute top-4 right-8 left-8 h-0.5 bg-slate-200" />
              <div
                className="absolute top-4 left-8 h-0.5 bg-emerald-500 transition-all"
                style={{
                  width: `${Math.min(100, ((activeStage - 1) / 3) * 85)}%`,
                }}
              />

              {stages.map((st) => {
                const isDone = st.step < activeStage;
                const isActive = st.step === activeStage;
                return (
                  <div
                    key={st.step}
                    className="relative z-10 flex w-1/4 flex-col items-center text-center"
                  >
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-all ${
                        isDone
                          ? 'bg-emerald-500 text-white'
                          : isActive
                            ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                            : 'border border-slate-200 bg-white text-slate-400'
                      }`}
                    >
                      {isDone ? <Check className="h-4 w-4" /> : st.step}
                    </div>
                    <p
                      className={`mt-2 text-xs font-semibold ${
                        isActive
                          ? 'text-indigo-700'
                          : isDone
                            ? 'text-slate-900'
                            : 'text-slate-400'
                      }`}
                    >
                      {st.title}
                    </p>
                    <p className="text-[11px] text-slate-400">{st.sub}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Smart Turn Alert Banner */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5 text-xs text-slate-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
              <div>
                <p className="font-semibold text-slate-900">
                  Smart Turn Alert:{' '}
                  <span className="font-normal text-slate-700">
                    {arrival.recommendation_message ||
                      'Monitoring queue movement for your optimal departure.'}
                  </span>
                </p>
                {arrival.recommended_departure_time ? (
                  <p className="mt-0.5 text-[11px] text-indigo-700">
                    Recommended departure:{' '}
                    <strong>
                      {formatClockTime(arrival.recommended_departure_time)}
                    </strong>{' '}
                    (includes {arrival.safety_buffer_minutes ?? 3} min buffer)
                  </p>
                ) : null}
              </div>
            </div>

            {['Booked', 'Waiting', 'Approaching'].includes(token.status) ? (
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={handleReschedule}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reschedule Token
                </button>
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Cancel
                </button>
              </div>
            ) : (
              <Link
                to="/my-tokens"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                View My Tokens
              </Link>
            )}
          </div>
        </div>

        {/* Right Column: Predictive Arrival Simulator & Hourly Crowd Forecast */}
        <div className="space-y-6 lg:col-span-5">
          {/* Predictive Arrival Simulator */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Predictive Arrival Simulator
                </h3>
                <p className="text-xs text-slate-500">
                  Slide travel time to see the queue when you arrive.
                </p>
              </div>
              <Badge variant="brand">AI Model Live</Badge>
            </div>

            <div className="mt-5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">
                  Travel Time to Venue
                </span>
                <span className="font-semibold text-indigo-600">
                  {simTravelTime} mins
                </span>
              </div>

              <input
                type="range"
                min={5}
                max={60}
                step={1}
                value={simTravelTime}
                onChange={(e) => runArrivalSimulation(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-indigo-600"
              />

              <div className="flex justify-between text-[11px] text-slate-400">
                <span>5m</span>
                <span className="font-medium text-indigo-600">
                  {simTravelTime}m selected
                </span>
                <span>60m</span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <p className="text-[11px] font-medium text-slate-500">
                  Queue at Arrival
                </p>
                <p className="mt-1 text-xl font-bold text-slate-900">
                  {simLoading ? '...' : `${arrival.queue_at_arrival ?? 0} people`}
                </p>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <p className="text-[11px] font-medium text-emerald-700">
                  Predicted Wait
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-700">
                  {simLoading
                    ? '...'
                    : `${arrival.predicted_wait_minutes ?? token.estimatedWaitMinutes} min wait`}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                Est. turn: {formatClockTime(arrival.estimated_turn_time)}
              </span>
              <span>
                Leave by:{' '}
                <strong>
                  {formatClockTime(arrival.recommended_departure_time)}
                </strong>
              </span>
            </div>
          </div>

          {/* Hourly Crowd Forecast */}
          <CrowdForecastPanel
            venueId={token.venue?._id || token.venueId}
            venueCategory={token.venue?.category || 'Hospitals'}
            activeCounters={token.activeCountersCount || 3}
            avgServiceTime={token.department?.avgServiceMinutes || 5.5}
          />
        </div>
      </div>
    </div>
  );
}
