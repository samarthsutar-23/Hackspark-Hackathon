import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  LayoutGrid,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  SkipForward,
  Users,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardContent, CardHeader } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Select } from '../../components/ui/Select';
import { StatCard } from '../../components/ui/StatCard';
import { useAuth } from '../../context/AuthContext';
import { adminApi, aiApi, queueApi } from '../../services/apiClient';
import { socket } from '../../services/socketClient';

const STATUS_VARIANTS = {
  Booked: 'brand',
  Waiting: 'brand',
  Approaching: 'warning',
  Called: 'success',
  'In Service': 'success',
  active: 'success',
  paused: 'warning',
  inactive: 'danger',
};

export function AdminDashboardPage() {
  const { user, login } = useAuth();
  const { openAuth } = useOutletContext();

  const [tab, setTab] = useState('queue');
  const [venues, setVenues] = useState([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [overview, setOverview] = useState(null);
  const [queueData, setQueueData] = useState({
    tokens: [],
    counters: [],
    departments: [],
  });
  const [analytics, setAnalytics] = useState(null);
  const [modelPerf, setModelPerf] = useState(null);
  const [selectedCounterId, setSelectedCounterId] = useState('');
  const [busyAction, setBusyAction] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Add Counter form state
  const [newCounterName, setNewCounterName] = useState('');
  const [newCounterNum, setNewCounterNum] = useState('');
  const [newCounterDeptId, setNewCounterDeptId] = useState('');
  const [newCounterEmployee, setNewCounterEmployee] = useState('');

  const isStaff = user && ['admin', 'employee'].includes(user.role);

  const loadDashboard = useCallback(async () => {
    if (!isStaff) return;
    setError('');
    try {
      const dashRes = await adminApi.dashboard({
        venueId: selectedVenueId || undefined,
      });
      const vList = dashRes.venues || [];
      setVenues(vList);
      setOverview(dashRes.overview);

      const activeVid = selectedVenueId || vList[0]?._id || '';
      if (!selectedVenueId && activeVid) {
        setSelectedVenueId(activeVid);
      }

      if (activeVid) {
        const [qRes, aRes, mRes] = await Promise.all([
          queueApi.getVenueQueue(activeVid),
          adminApi.analytics({ venueId: activeVid }),
          aiApi.modelPerformance(),
        ]);
        setQueueData({
          tokens: qRes.tokens || [],
          counters: qRes.counters || [],
          departments: qRes.departments || [],
        });
        setAnalytics(aRes.analytics);
        setModelPerf(mRes.performance);

        if (qRes.counters?.length && !selectedCounterId) {
          const firstActive =
            qRes.counters.find((c) => c.status === 'active') || qRes.counters[0];
          setSelectedCounterId(firstActive._id);
        }
        if (qRes.departments?.length && !newCounterDeptId) {
          setNewCounterDeptId(qRes.departments[0]._id);
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }, [isStaff, selectedVenueId, selectedCounterId, newCounterDeptId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!isStaff || !selectedVenueId) return undefined;
    socket.emit('subscribe:venue', selectedVenueId);
    const onQueueChange = () => loadDashboard();
    socket.on('queue:updated', onQueueChange);
    socket.on('venue:summary_updated', onQueueChange);
    return () => {
      socket.emit('unsubscribe:venue', selectedVenueId);
      socket.off('queue:updated', onQueueChange);
      socket.off('venue:summary_updated', onQueueChange);
    };
  }, [isStaff, selectedVenueId, loadDashboard]);

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-semibold text-slate-900">
          Business &amp; Staff Operations Portal
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Sign in with an Administrator or Staff account to manage queues, call
          tokens, control counters, and view analytics.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={() => openAuth('login')}>Sign In</Button>
          <Button
            variant="secondary"
            onClick={() =>
              login({ email: 'admin@queuesense.ai', password: 'Demo@1234' })
            }
          >
            Quick Demo Admin
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              login({ email: 'staff@queuesense.ai', password: 'Demo@1234' })
            }
          >
            Quick Demo Staff
          </Button>
        </div>
      </div>
    );
  }

  const runAction = async (label, fn) => {
    setBusyAction(label);
    setError('');
    setNotice('');
    try {
      await fn();
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleCallNext = () =>
    runAction('call-next', async () => {
      const res = await queueApi.callNext({
        venueId: selectedVenueId,
        counterId: selectedCounterId,
      });
      setNotice(`Called token ${res.token?.tokenNumber} to counter.`);
    });

  const handleComplete = (tokenId) =>
    runAction(tokenId, async () => {
      await queueApi.complete(tokenId);
      setNotice('Token marked completed and recorded into queue history.');
    });

  const handleSkip = (tokenId) =>
    runAction(tokenId, async () => {
      await queueApi.skip(tokenId);
      setNotice('Token marked as No Show.');
    });

  const handleTransfer = (tokenId, counterId) => {
    if (!counterId) return;
    runAction(tokenId, async () => {
      await queueApi.transfer(tokenId, counterId);
      setNotice('Token transferred to selected counter.');
    });
  };

  const handleCounterStatus = (counter, status) =>
    runAction(counter._id, async () => {
      await adminApi.updateCounter(counter._id, { status });
      setNotice(`${counter.name} updated to ${status}.`);
    });

  const handleCreateCounter = (e) => {
    e.preventDefault();
    runAction('create-counter', async () => {
      await adminApi.createCounter({
        venueId: selectedVenueId,
        departmentId: newCounterDeptId,
        name: newCounterName,
        counterNumber: Number(newCounterNum),
        assignedEmployeeName: newCounterEmployee,
      });
      setNewCounterName('');
      setNewCounterNum('');
      setNewCounterEmployee('');
      setNotice('New counter created and activated.');
    });
  };

  const handleRetrain = () =>
    runAction('retrain', async () => {
      const res = await aiApi.retrain();
      setModelPerf(res.metadata);
      setNotice(
        `ML model retrained (${res.metadata?.selected_model}, MAE ${res.metadata?.metrics?.mae}m).`
      );
    });

  return (
    <div className="space-y-7">
      <PageHeader
        title="Business Operations & Analytics"
        description="Real-time queue orchestration, counter control, and AI performance telemetry."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              tone="dark"
              ariaLabel="Select venue"
              value={selectedVenueId}
              onChange={(id) => {
                setSelectedVenueId(id);
                setSelectedCounterId('');
              }}
              options={venues.map((v) => ({ value: v._id, label: v.name }))}
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={loadDashboard}
              disabled={Boolean(busyAction)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          {notice}
        </div>
      ) : null}

      {/* Overview KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Tokens Today"
          value={overview?.totalTokensToday ?? 0}
          icon={LayoutGrid}
        />
        <StatCard
          label="Currently Waiting"
          value={overview?.currentlyWaiting ?? 0}
          icon={Users}
        />
        <StatCard
          label="Avg Wait Time"
          value={`${overview?.averageWaitMinutes ?? 0}m`}
          icon={Clock}
        />
        <StatCard
          label="Active Counters"
          value={`${overview?.activeCounters ?? 0}/${overview?.totalCounters ?? 0}`}
          icon={Activity}
        />
        <StatCard
          label="Completed"
          value={overview?.completedTokens ?? 0}
          icon={CheckCircle2}
        />
        <StatCard
          label="Cancelled / Skip"
          value={overview?.cancelledTokens ?? 0}
          icon={XCircle}
        />
      </div>

      {/* Section Tabs */}
      <div className="glass inline-flex flex-wrap gap-1 rounded-2xl border border-slate-200 p-1.5 shadow-sm">
        {[
          { id: 'queue', label: 'Queue Management' },
          { id: 'analytics', label: 'Analytics & AI Performance' },
          { id: 'counters', label: 'Counter Management' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all duration-200 ${
              tab === item.id
                ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30'
                : 'text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Queue Management */}
      {tab === 'queue' ? (
        <div className="space-y-6">
          <Card className="rounded-2xl">
            <CardHeader
              title="Dispatch Next Token"
              description="Select an active counter and call the next customer in queue."
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedCounterId}
                    onChange={(e) => setSelectedCounterId(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
                  >
                    {queueData.counters.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} ({c.status})
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    onClick={handleCallNext}
                    disabled={!selectedCounterId || busyAction === 'call-next'}
                  >
                    <PlayCircle className="h-4 w-4" />
                    Call Next Token
                  </Button>
                </div>
              }
            />
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {queueData.counters.map((c) => (
                  <div
                    key={c._id}
                    className="hover-lift flex items-center gap-2 rounded-xl border border-slate-200 bg-gradient-to-br from-white to-indigo-50/60 px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-slate-800">
                      {c.name}
                    </span>
                    <Badge variant={STATUS_VARIANTS[c.status] || 'neutral'}>
                      {c.status}
                    </Badge>
                    <button
                      type="button"
                      onClick={() =>
                        handleCounterStatus(
                          c,
                          c.status === 'active' ? 'paused' : 'active'
                        )
                      }
                      className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-800"
                    >
                      {c.status === 'active' ? (
                        <>
                          <PauseCircle className="h-3.5 w-3.5" /> Pause
                        </>
                      ) : (
                        <>
                          <PlayCircle className="h-3.5 w-3.5" /> Resume
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                  <thead className="bg-gradient-to-r from-indigo-50 to-violet-50 text-indigo-900/70">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Token</th>
                      <th className="px-4 py-3 font-semibold">Customer</th>
                      <th className="px-4 py-3 font-semibold">Department</th>
                      <th className="px-4 py-3 font-semibold">Counter</th>
                      <th className="px-4 py-3 font-semibold">Est. Wait</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {queueData.tokens.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-8 text-center text-slate-500"
                        >
                          No active tokens in queue for this venue.
                        </td>
                      </tr>
                    ) : (
                      queueData.tokens.map((t) => (
                        <tr key={t._id} className="transition-colors hover:bg-indigo-50/50">
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {t.tokenNumber}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-800">
                              {t.customerName}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {t.contactInfo}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {t.departmentId?.name || '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {t.counterId?.name || 'Unassigned'}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-700">
                            {t.estimatedWaitMinutes}m
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant={STATUS_VARIANTS[t.status] || 'brand'}>
                              {t.status}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleComplete(t._id)}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSkip(t._id)}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 font-medium text-amber-700 hover:bg-amber-100"
                              >
                                <SkipForward className="h-3.5 w-3.5" />
                                Skip
                              </button>
                              <select
                                defaultValue=""
                                onChange={(e) =>
                                  handleTransfer(t._id, e.target.value)
                                }
                                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-600"
                              >
                                <option value="" disabled>
                                  Transfer...
                                </option>
                                {queueData.counters.map((c) => (
                                  <option key={c._id} value={c._id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 2: Analytics & AI Performance */}
      {tab === 'analytics' ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl">
            <CardHeader
              title="Hourly Visitor & Wait Trends"
              description={`Avg service time: ${analytics?.avgServiceTime ?? 0}m • Peak hour: ${analytics?.peakHour?.label ?? '—'}`}
              action={<BarChart3 className="h-4 w-4 text-indigo-600" />}
            />
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics?.hourlyTrends || []}>
                  <defs>
                    <linearGradient id="gVisitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#818cf8" />
                      <stop offset="100%" stopColor="#4f46e5" />
                    </linearGradient>
                    <linearGradient id="gWait" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6ee7b7" />
                      <stop offset="100%" stopColor="#059669" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip cursor={{ fill: "rgba(99,102,241,0.06)" }} contentStyle={{ borderRadius: 12, borderColor: "#e0e7ff", fontSize: 12, boxShadow: "0 10px 30px -10px rgba(79,70,229,.3)" }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="visitors"
                    name="Visitors"
                    fill="url(#gVisitors)"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="actualWait"
                    name="Avg Actual Wait (m)"
                    fill="url(#gWait)"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader
              title="Predicted vs Actual Waiting Times"
              description="Tracks prediction accuracy from completed tokens."
            />
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics?.predVsActual || []}>
                  <defs>
                    <linearGradient id="gPred" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gAct" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="sample" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, borderColor: "#e0e7ff", fontSize: 12 }} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="predicted"
                    name="Predicted (m)"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fill="url(#gPred)"
                    activeDot={{ r: 5 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="Actual (m)"
                    stroke="#10b981"
                    strokeWidth={2.5}
                    strokeDasharray="5 4"
                    fill="url(#gAct)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader
              title="Counter Utilization"
              description="Processed volume and status per counter."
            />
            <CardContent className="space-y-3">
              {(analytics?.counterUtilization || []).map((c) => (
                <div key={c.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {c.name} ({c.status})
                    </span>
                    <span className="text-slate-500">
                      {c.handledTokens} handled ({c.utilizationPct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-inset ring-slate-200/70">
                    <div
                      className="animate-grow-x pattern-diagonal h-full rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 shadow-[0_0_12px_rgba(99,102,241,.5)]"
                      style={{ width: `${c.utilizationPct}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-2xl">
            <CardHeader
              title="ML Model Training & Evaluation"
              description={`Active model: ${modelPerf?.selected_model || 'Loading...'}`}
              action={
                user?.role === 'admin' ? (
                  <Button
                    size="sm"
                    onClick={handleRetrain}
                    disabled={busyAction === 'retrain'}
                  >
                    <Cpu className="h-3.5 w-3.5" />
                    {busyAction === 'retrain' ? 'Retraining...' : 'Retrain Model'}
                  </Button>
                ) : null
              }
            />
            <CardContent className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3 rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 p-4 text-center [&>div]:rounded-lg [&>div]:bg-white/80 [&>div]:py-2 [&>div]:shadow-sm [&>div]:transition-transform [&>div:hover]:-translate-y-1">
                <div>
                  <p className="text-slate-400">MAE</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {modelPerf?.metrics?.mae ?? '—'}m
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">RMSE</p>
                  <p className="mt-1 text-lg font-bold text-slate-900">
                    {modelPerf?.metrics?.rmse ?? '—'}m
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">R² Score</p>
                  <p className="mt-1 text-lg font-bold text-emerald-700">
                    {modelPerf?.metrics?.r2 ?? '—'}
                  </p>
                </div>
              </div>
              <p className="text-slate-500">
                Version: <span className="font-mono">{modelPerf?.model_version}</span>{' '}
                &bull; Total samples: {modelPerf?.total_samples ?? '—'}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Tab 3: Counter Management */}
      {tab === 'counters' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="rounded-2xl lg:col-span-7">
            <CardHeader
              title="Service Counters"
              description="Manage active, paused, and inactive counters."
            />
            <CardContent className="divide-y divide-slate-100">
              {queueData.counters.map((c) => (
                <div
                  key={c._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {c.name}{' '}
                      <span className="text-xs font-normal text-slate-500">
                        (#{c.counterNumber})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      Staff: {c.assignedEmployeeName || 'Unassigned'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant={STATUS_VARIANTS[c.status] || 'neutral'}>
                      {c.status}
                    </Badge>
                    <select
                      value={c.status}
                      onChange={(e) => handleCounterStatus(c, e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="rounded-2xl lg:col-span-5">
            <CardHeader
              title="Add New Counter"
              description="Configure a new service desk and assign staff."
            />
            <CardContent>
              {user?.role !== 'admin' ? (
                <p className="text-xs text-slate-500">
                  Only administrators can create new counters.
                </p>
              ) : (
                <form onSubmit={handleCreateCounter} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Counter Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newCounterName}
                      onChange={(e) => setNewCounterName(e.target.value)}
                      placeholder="e.g. Counter 5"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Counter #
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={newCounterNum}
                        onChange={(e) => setNewCounterNum(e.target.value)}
                        placeholder="5"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Department
                      </label>
                      <select
                        value={newCounterDeptId}
                        onChange={(e) => setNewCounterDeptId(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                      >
                        {queueData.departments.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Assigned Employee
                    </label>
                    <input
                      type="text"
                      value={newCounterEmployee}
                      onChange={(e) => setNewCounterEmployee(e.target.value)}
                      placeholder="e.g. Dr. Aditi Rao"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={busyAction === 'create-counter'}
                  >
                    <Plus className="h-4 w-4" />
                    Add Counter
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
