import Counter from '../models/Counter.js';
import CrowdForecast from '../models/CrowdForecast.js';
import Department from '../models/Department.js';
import Queue from '../models/Queue.js';
import QueueHistory from '../models/QueueHistory.js';
import Token, { ACTIVE_TOKEN_STATUSES } from '../models/Token.js';
import Venue from '../models/Venue.js';
import {
  getModelPerformance,
  predictArrivalRecommendation,
  predictCrowdForecast,
  predictWaitTime,
  retrainMlModel,
} from '../services/mlClient.service.js';
import asyncHandler from '../utils/asyncHandler.js';

export const predictWait = asyncHandler(async (req, res) => {
  const result = await predictWaitTime(req.body);
  res.status(200).json({ success: true, ...result });
});

export const arrivalRecommendation = asyncHandler(async (req, res) => {
  let payload = { ...req.body };

  if (req.body.tokenId) {
    const token = await Token.findById(req.body.tokenId).lean();
    if (token) {
      const [venue, department, queue, activeCounters, aheadCount] =
        await Promise.all([
          Venue.findById(token.venueId).lean(),
          Department.findById(token.departmentId).lean(),
          Queue.findById(token.queueId).lean(),
          Counter.countDocuments({
            venueId: token.venueId,
            departmentId: token.departmentId,
            status: 'active',
          }),
          Token.countDocuments({
            venueId: token.venueId,
            departmentId: token.departmentId,
            status: { $in: ['Booked', 'Waiting', 'Approaching', 'Called'] },
            sequenceNumber: { $lt: token.sequenceNumber },
          }),
        ]);

      payload = {
        ...payload,
        people_ahead: aheadCount,
        avg_service_time: department?.avgServiceMinutes || 6,
        active_counters: Math.max(1, activeCounters),
        historical_service_duration: queue?.avgServiceMinutes || 6,
        current_queue_length: aheadCount + 1,
        venue_category: venue?.category || 'Other',
        operational_status:
          queue?.operationalStatus === 'paused'
            ? 'delayed'
            : queue?.operationalStatus || 'normal',
        safety_buffer_minutes: venue?.safetyBufferMinutes ?? 3,
      };
    }
  }

  const result = await predictArrivalRecommendation(payload);
  res.status(200).json({ success: true, ...result });
});

export const crowdForecast = asyncHandler(async (req, res) => {
  const { venueId, targetDate, range } = req.body;
  let venue = null;
  let activeCounters = 2;
  let avgService = 6;
  let activeCount = 5;

  if (venueId) {
    const [v, counters, depts, tokenCount] = await Promise.all([
      Venue.findById(venueId).lean(),
      Counter.countDocuments({ venueId, status: 'active' }),
      Department.find({ venueId }).lean(),
      Token.countDocuments({ venueId, status: { $in: ACTIVE_TOKEN_STATUSES } }),
    ]);
    venue = v;
    activeCounters = Math.max(1, counters);
    avgService = depts[0]?.avgServiceMinutes || 6;
    activeCount = Math.max(3, tokenCount || 4);
  }

  const basePayload = {
    venue_category: req.body.venueCategory || venue?.category || 'Other',
    active_counters: req.body.activeCounters || activeCounters,
    avg_service_time: req.body.avgServiceTime || avgService,
    baseline_queue_length: activeCount,
  };

  if (range === 'weekly') {
    const start = targetDate ? new Date(targetDate) : new Date();
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getTime() + i * 86400000);
      const isoDate = d.toISOString().split('T')[0];
      const dayForecast = await predictCrowdForecast({
        ...basePayload,
        target_date: isoDate,
      });
      const avgWait = Math.round(
        dayForecast.hourly_forecast.reduce(
          (sum, slot) => sum + slot.expected_wait_minutes,
          0
        ) / dayForecast.hourly_forecast.length
      );
      const peakWait = Math.max(
        ...dayForecast.hourly_forecast.map((s) => s.expected_wait_minutes)
      );
      days.push({
        date: isoDate,
        dayLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
        avgWaitMinutes: avgWait,
        peakWaitMinutes: peakWait,
        bestWindow: dayForecast.best_time_to_visit,
        crowdLevel: avgWait <= 10 ? 'Low' : avgWait <= 18 ? 'Moderate' : 'Peak',
      });
    }

    return res.status(200).json({
      success: true,
      range: 'weekly',
      venueId,
      weekly_forecast: days,
    });
  }

  const resolvedDate = (() => {
    if (targetDate) return targetDate;
    const d = new Date();
    if (range === 'tomorrow') d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  })();

  const forecast = await predictCrowdForecast({
    ...basePayload,
    target_date: resolvedDate,
  });

  if (venueId && forecast.hourly_forecast?.length) {
    await Promise.all(
      forecast.hourly_forecast.map((slot) =>
        CrowdForecast.findOneAndUpdate(
          { venueId, targetDate: forecast.target_date, hour: slot.hour },
          {
            venueId,
            targetDate: forecast.target_date,
            hour: slot.hour,
            predictedQueueSize: slot.predicted_queue_size,
            expectedWaitMinutes: slot.expected_wait_minutes,
            crowdLevel: slot.crowd_level,
            isBestWindow: slot.is_best_window,
            modelVersion: forecast.model_version,
          },
          { upsert: true }
        )
      )
    );
  }

  res.status(200).json({
    success: true,
    range: range || 'today',
    ...forecast,
  });
});

export const modelPerformance = asyncHandler(async (_req, res) => {
  const perf = await getModelPerformance();
  res.status(200).json({ success: true, performance: perf });
});

export const retrainModel = asyncHandler(async (_req, res) => {
  const history = await QueueHistory.find().sort({ recordedAt: -1 }).limit(1000).lean();
  const formatted = history.map((h) => ({
    people_ahead: h.peopleAheadAtArrival,
    avg_service_time: h.avgServiceMinutes,
    active_counters: h.activeCounters,
    historical_service_duration: h.actualServiceMinutes || h.avgServiceMinutes,
    current_queue_length: h.queueLengthAtArrival,
    hour_of_day: h.hourOfDay,
    day_of_week: h.dayOfWeek,
    venue_category: h.venueCategory,
    operational_status: h.operationalStatus,
    historical_crowd_factor: 1.0,
    actual_wait_minutes: h.actualWaitMinutes,
  }));

  const result = await retrainMlModel(formatted);
  res.status(200).json({ success: true, ...result });
});
