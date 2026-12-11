import {
  ArrowRight,
  Clock,
  RefreshCw,
  Search,
  Ticket,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { tokensApi } from '../services/apiClient';
import { socket } from '../services/socketClient';

const STATUS_BADGE = {
  Booked: 'brand',
  Waiting: 'brand',
  Approaching: 'warning',
  Called: 'success',
  'In Service': 'success',
  Completed: 'neutral',
  Cancelled: 'danger',
  'No Show': 'danger',
};

export function MyTokensPage() {
  const { openBooking } = useOutletContext();
  const navigate = useNavigate();

  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lookup, setLookup] = useState('');
  const [error, setError] = useState('');

  const loadTokens = useCallback(async () => {
    setLoading(true);
    try {
      const res = await tokensApi.myTokens();
      setTokens(res.tokens || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTokens();
    const onUpdate = () => loadTokens();
    socket.on('token:updated', onUpdate);
    socket.on('venue:summary_updated', onUpdate);
    return () => {
      socket.off('token:updated', onUpdate);
      socket.off('venue:summary_updated', onUpdate);
    };
  }, [loadTokens]);

  const handleLookup = async (e) => {
    e.preventDefault();
    if (!lookup.trim()) return;
    setError('');
    try {
      const res = await tokensApi.lookup(lookup.trim());
      if (res.token?._id) {
        navigate(`/tracker/${res.token._id}`);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCancel = async (id) => {
    await tokensApi.cancel(id).catch(() => {});
    loadTokens();
  };

  const handleReschedule = async (id) => {
    await tokensApi.reschedule(id, {}).catch(() => {});
    loadTokens();
  };

  const activeTokens = tokens.filter((t) =>
    ['Booked', 'Waiting', 'Approaching', 'Called', 'In Service'].includes(
      t.status
    )
  );
  const pastTokens = tokens.filter(
    (t) =>
      !['Booked', 'Waiting', 'Approaching', 'Called', 'In Service'].includes(
        t.status
      )
  );

  return (
    <div className="space-y-8">
      <PageHeader
        title="My Virtual Tokens"
        description="Manage active queue bookings, open live trackers, or review booking history."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleLookup} className="flex items-center gap-1.5">
              <input
                type="text"
                value={lookup}
                onChange={(e) => setLookup(e.target.value)}
                placeholder="Find #A-042..."
                className="w-36 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Search className="h-3.5 w-3.5" />
                Track
              </Button>
            </form>
            <Button size="sm" onClick={() => openBooking(null)}>
              Book Virtual Token
            </Button>
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}

      <section className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
          Active Tokens ({activeTokens.length})
        </h2>

        {loading ? (
          <div className="h-36 animate-pulse rounded-2xl bg-white/80" />
        ) : activeTokens.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
            <Ticket className="mx-auto h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No active tokens
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Book a virtual token at any venue to track your turn in real time.
            </p>
            <Button className="mt-4" size="sm" onClick={() => openBooking(null)}>
              Explore &amp; Book
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {activeTokens.map((t) => (
              <div
                key={t._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xl font-bold text-slate-900">
                        {t.tokenNumber}
                      </span>
                      <Badge variant={STATUS_BADGE[t.status] || 'brand'}>
                        {t.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-800">
                      {t.venue?.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {t.department?.name} &bull; {t.peopleAhead ?? 0} ahead
                    </p>
                  </div>

                  <div className="rounded-xl bg-indigo-50 px-3 py-2 text-right">
                    <p className="text-[10px] font-medium uppercase text-indigo-600">
                      Est. Wait
                    </p>
                    <p className="text-lg font-bold text-indigo-700">
                      {t.estimatedWaitMinutes}m
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleReschedule(t._id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-indigo-700"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCancel(t._id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-800"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  </div>

                  <Link
                    to={`/tracker/${t._id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                  >
                    Live Tracker <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {pastTokens.length > 0 ? (
        <section className="space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Booking History ({pastTokens.length})
          </h2>
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Token</th>
                  <th className="px-4 py-3 font-semibold">Venue</th>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Booked</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pastTokens.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {t.tokenNumber}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.venue?.name}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {t.department?.name}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(t.bookedAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={STATUS_BADGE[t.status] || 'neutral'}>
                        {t.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
