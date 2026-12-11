import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import Queue from '../models/Queue.js';
import Token from '../models/Token.js';
import Venue from '../models/Venue.js';
import {
  predictArrivalRecommendation,
  predictCrowdForecast,
  predictWaitTime,
} from '../services/mlClient.service.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

async function buildVenueCardPayload(venue, travelMinutes = 25) {
  const [departments, counters, queues, activeTokens] = await Promise.all([
    Department.find({ venueId: venue._id, isActive: true }).lean(),
    Counter.find({ venueId: venue._id }).lean(),
    Queue.find({ venueId: venue._id }).lean(),
    Token.find({
      venueId: venue._id,
      status: { $in: ['Booked', 'Waiting', 'Approaching', 'Called'] },
    }).lean(),
  ]);

  const activeCounters = counters.filter((c) => c.status === 'active').length;
  const totalCounters = counters.length;
  const primaryDept = departments[0];
  const primaryQueue = queues[0];
  const avgService = primaryDept?.avgServiceMinutes || 6;
  const queueLength = activeTokens.length;
  const opStatus =
    primaryQueue?.operationalStatus === 'paused'
      ? 'delayed'
      : primaryQueue?.operationalStatus || 'normal';

  const now = new Date();
  const [currentWaitPred, arrivalPred, forecast] = await Promise.all([
    predictWaitTime({
      people_ahead: queueLength,
      avg_service_time: avgService,
      active_counters: Math.max(1, activeCounters),
      historical_service_duration: avgService,
      current_queue_length: queueLength,
      hour_of_day: now.getHours(),
      day_of_week: (now.getDay() + 6) % 7,
      venue_category: venue.category,
      operational_status: opStatus,
    }),
    predictArrivalRecommendation({
      people_ahead: queueLength,
      avg_service_time: avgService,
      active_counters: Math.max(1, activeCounters),
      historical_service_duration: avgService,
      current_queue_length: queueLength,
      venue_category: venue.category,
      operational_status: opStatus,
      travel_time_minutes: travelMinutes,
      safety_buffer_minutes: venue.safetyBufferMinutes ?? 3,
      simulation_mode: 'walk_in',
    }),
    predictCrowdForecast({
      venue_category: venue.category,
      active_counters: Math.max(1, activeCounters),
      avg_service_time: avgService,
      baseline_queue_length: Math.max(3, queueLength || 4),
    }),
  ]);

  const crowdLevel =
    arrivalPred.predicted_wait_minutes <= 8
      ? 'Low'
      : arrivalPred.predicted_wait_minutes <= 16
        ? 'Moderate'
        : 'Peak';

  return {
    ...venue,
    departments,
    activeCounters,
    totalCounters,
    activeQueueCount: queueLength,
    currentWaitMinutes: currentWaitPred.predicted_wait_minutes,
    predictedAtArrivalMinutes: arrivalPred.predicted_wait_minutes,
    queueAtArrival: arrivalPred.queue_at_arrival,
    predictionConfidence: arrivalPred.confidence,
    crowdLevel,
    aiRecommendedNow: arrivalPred.predicted_wait_minutes <= 6,
    bestTimeToVisit: forecast.best_time_to_visit,
    crowdTrend: forecast.hourly_forecast.map((slot) => ({
      label: slot.label,
      wait: slot.expected_wait_minutes,
      level: slot.crowd_level,
    })),
  };
}

export const listVenues = asyncHandler(async (req, res) => {
  const { search, city, category, travelTime } = req.query;
  const travelMinutes = Math.max(0, Math.min(180, Number(travelTime) || 25));

  const query = { isActive: true };
  if (category && category !== 'All') {
    query.category = category;
  }
  if (city) {
    query.city = new RegExp(city.trim(), 'i');
  }
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [{ name: regex }, { address: regex }, { city: regex }, { category: regex }];
  }

  const venues = await Venue.find(query).sort({ isDemo: -1, name: 1 }).lean();
  const enriched = await Promise.all(
    venues.map((venue) => buildVenueCardPayload(venue, travelMinutes))
  );

  res.status(200).json({
    success: true,
    travelTimeMinutes: travelMinutes,
    count: enriched.length,
    venues: enriched,
  });
});

export const getNearbyVenues = asyncHandler(async (req, res) => {
  const travelMinutes = Math.max(0, Number(req.query.travelTime) || 20);
  const venues = await Venue.find({ isActive: true })
    .sort({ distanceKm: 1 })
    .limit(10)
    .lean();

  const enriched = await Promise.all(
    venues.map((venue) => buildVenueCardPayload(venue, travelMinutes))
  );

  res.status(200).json({
    success: true,
    count: enriched.length,
    venues: enriched,
  });
});

export const getVenueById = asyncHandler(async (req, res) => {
  const venue = await Venue.findById(req.params.id).lean();
  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  const travelMinutes = Math.max(0, Number(req.query.travelTime) || 20);
  const enriched = await buildVenueCardPayload(venue, travelMinutes);

  res.status(200).json({
    success: true,
    venue: enriched,
  });
});
