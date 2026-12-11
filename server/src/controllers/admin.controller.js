import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import PredictionHistory from '../models/PredictionHistory.js';
import Queue from '../models/Queue.js';
import QueueHistory from '../models/QueueHistory.js';
import Token, { ACTIVE_TOKEN_STATUSES } from '../models/Token.js';
import User from '../models/User.js';
import Venue from '../models/Venue.js';
import { recalculateQueueForDepartment } from '../services/queueEngine.service.js';
import { emitVenueQueueUpdate } from '../sockets/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getDashboardOverview = asyncHandler(async (req, res) => {
  const { venueId } = req.query;
  const filter = venueId ? { venueId } : {};

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [
    venues,
    totalToday,
    currentlyWaiting,
    completedCount,
    cancelledCount,
    activeCounters,
    totalCounters,
    waitingTokens,
  ] = await Promise.all([
    Venue.find({ isActive: true }).sort({ name: 1 }).lean(),
    Token.countDocuments({ ...filter, bookedAt: { $gte: startOfDay } }),
    Token.countDocuments({
      ...filter,
      status: { $in: ['Booked', 'Waiting', 'Approaching', 'Called'] },
    }),
    Token.countDocuments({ ...filter, status: 'Completed' }),
    Token.countDocuments({ ...filter, status: { $in: ['Cancelled', 'No Show'] } }),
    Counter.countDocuments({ ...filter, status: 'active' }),
    Counter.countDocuments(filter),
    Token.find({
      ...filter,
      status: { $in: ACTIVE_TOKEN_STATUSES },
    })
      .select('estimatedWaitMinutes')
      .lean(),
  ]);

  const avgWaitMinutes = waitingTokens.length
    ? Math.round(
        waitingTokens.reduce((s, t) => s + (t.estimatedWaitMinutes || 0), 0) /
          waitingTokens.length
      )
    : 0;

  res.status(200).json({
    success: true,
    venues,
    overview: {
      totalTokensToday: totalToday,
      currentlyWaiting,
      averageWaitMinutes: avgWaitMinutes,
      activeCounters,
      totalCounters,
      completedTokens: completedCount,
      cancelledTokens: cancelledCount,
    },
  });
});

export const getAnalytics = asyncHandler(async (req, res) => {
  const { venueId } = req.query;
  const filter = venueId ? { venueId } : {};

  const [history, predictions, counters] = await Promise.all([
    QueueHistory.find(filter).sort({ recordedAt: -1 }).limit(200).lean(),
    PredictionHistory.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
    Counter.find(filter).lean(),
  ]);

  // Hourly visitor & wait trend
  const hourlyMap = new Map();
  for (let h = 9; h <= 18; h++) {
    hourlyMap.set(h, { hour: h, visitors: 0, totalWait: 0, totalPredicted: 0, totalService: 0 });
  }
  for (const row of history) {
    const slot = hourlyMap.get(row.hourOfDay);
    if (slot) {
      slot.visitors += 1;
      slot.totalWait += row.actualWaitMinutes;
      slot.totalPredicted += row.predictedWaitMinutes;
      slot.totalService += row.actualServiceMinutes || row.avgServiceMinutes;
    }
  }

  const hourlyTrends = Array.from(hourlyMap.values()).map((s) => ({
    label: `${s.hour <= 12 ? s.hour : s.hour - 12} ${s.hour < 12 ? 'AM' : 'PM'}`,
    visitors: s.visitors,
    actualWait: s.visitors ? Math.round(s.totalWait / s.visitors) : 0,
    predictedWait: s.visitors ? Math.round(s.totalPredicted / s.visitors) : 0,
    avgService: s.visitors ? Number((s.totalService / s.visitors).toFixed(1)) : 0,
  }));

  const avgServiceTime = history.length
    ? Number(
        (
          history.reduce((sum, r) => sum + (r.actualServiceMinutes || r.avgServiceMinutes), 0) /
          history.length
        ).toFixed(1)
      )
    : 0;

  const peakHour = hourlyTrends.reduce(
    (best, cur) => (cur.visitors > best.visitors ? cur : best),
    hourlyTrends[0] || { label: '—', visitors: 0 }
  );

  const counterUtilization = counters.map((c) => {
    const handled = history.filter(
      (h) => h.counterId && h.counterId.toString() === c._id.toString()
    ).length;
    return {
      name: c.name,
      status: c.status,
      handledTokens: handled,
      utilizationPct: Math.min(100, c.status === 'active' ? 45 + handled * 4 : 0),
    };
  });

  const predVsActual = predictions.slice(0, 15).reverse().map((p, idx) => ({
    sample: `#${idx + 1}`,
    predicted: p.predictedWaitMinutes,
    actual: p.actualWaitMinutes ?? p.predictedWaitMinutes,
    error: p.absoluteError ?? 0,
  }));

  res.status(200).json({
    success: true,
    analytics: {
      avgServiceTime,
      peakHour,
      hourlyTrends,
      counterUtilization,
      predVsActual,
      totalHistoricalSamples: history.length,
    },
  });
});

export const listCounters = asyncHandler(async (req, res) => {
  const { venueId } = req.query;
  const filter = venueId ? { venueId } : {};
  const [counters, departments] = await Promise.all([
    Counter.find(filter)
      .populate('departmentId', 'name code')
      .populate('currentTokenId', 'tokenNumber status customerName')
      .sort({ counterNumber: 1 })
      .lean(),
    Department.find(filter).lean(),
  ]);

  res.status(200).json({ success: true, counters, departments });
});

export const createCounter = asyncHandler(async (req, res) => {
  const {
    venueId,
    departmentId,
    name,
    counterNumber,
    assignedEmployeeName,
    serviceCategories,
  } = req.body;

  const existing = await Counter.findOne({ venueId, counterNumber });
  if (existing) {
    throw new ApiError(409, `Counter #${counterNumber} already exists at this venue.`);
  }

  const counter = await Counter.create({
    venueId,
    departmentId,
    name,
    counterNumber,
    assignedEmployeeName: assignedEmployeeName || '',
    serviceCategories: serviceCategories || [],
    status: 'active',
  });

  await recalculateQueueForDepartment(venueId, departmentId);
  emitVenueQueueUpdate(venueId, { venueId, action: 'counter_created' });

  res.status(201).json({ success: true, counter });
});

export const updateCounter = asyncHandler(async (req, res) => {
  const counter = await Counter.findById(req.params.id);
  if (!counter) {
    throw new ApiError(404, 'Counter not found.');
  }

  const { name, status, assignedEmployeeName, serviceCategories, departmentId } =
    req.body;

  if (name) counter.name = name;
  if (status) counter.status = status;
  if (assignedEmployeeName !== undefined) {
    counter.assignedEmployeeName = assignedEmployeeName;
  }
  if (serviceCategories) counter.serviceCategories = serviceCategories;
  if (departmentId) counter.departmentId = departmentId;

  await counter.save();

  // Keep queue operational status synced if all counters are paused
  const activeCount = await Counter.countDocuments({
    venueId: counter.venueId,
    departmentId: counter.departmentId,
    status: 'active',
  });
  await Queue.updateOne(
    { venueId: counter.venueId, departmentId: counter.departmentId },
    { operationalStatus: activeCount === 0 ? 'paused' : 'normal' }
  );

  await recalculateQueueForDepartment(counter.venueId, counter.departmentId);
  emitVenueQueueUpdate(counter.venueId.toString(), {
    venueId: counter.venueId.toString(),
    action: 'counter_updated',
  });

  res.status(200).json({ success: true, counter });
});

export const listEmployees = asyncHandler(async (_req, res) => {
  const staff = await User.find({ role: { $in: ['employee', 'admin'] } })
    .select('name email role assignedVenueId')
    .lean();
  res.status(200).json({ success: true, employees: staff });
});
