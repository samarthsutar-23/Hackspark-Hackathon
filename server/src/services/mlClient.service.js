import axios from 'axios';
import env from '../config/env.js';

const mlHttp = axios.create({
  baseURL: `${env.mlServiceUrl}/api/v1`,
  timeout: 10000,
});

const HOURLY_CURVES = {
  Hospitals: { 9: 1.25, 10: 1.45, 11: 1.45, 12: 1.35, 13: 1.15, 14: 0.95, 15: 0.72, 16: 0.7, 17: 1.05, 18: 1.15 },
  Banks: { 9: 0.95, 10: 1.35, 11: 1.45, 12: 1.4, 13: 1.2, 14: 1.0, 15: 0.8, 16: 0.78, 17: 0.9, 18: 0.7 },
  Restaurants: { 9: 0.6, 10: 0.7, 11: 0.95, 12: 1.45, 13: 1.5, 14: 1.2, 15: 0.65, 16: 0.6, 17: 0.85, 18: 1.25 },
  'College Offices': { 9: 0.85, 10: 1.15, 11: 1.4, 12: 1.4, 13: 1.3, 14: 1.1, 15: 0.9, 16: 0.68, 17: 0.65, 18: 0.55 },
};

function fallbackWaitPrediction(payload) {
  const peopleAhead = Math.max(0, Number(payload.people_ahead ?? 0));
  const avgService = Math.max(1, Number(payload.avg_service_time ?? 6));
  const activeCounters = Math.max(1, Number(payload.active_counters ?? 2));
  const statusFactor =
    payload.operational_status === 'delayed'
      ? 1.35
      : payload.operational_status === 'busy'
        ? 1.15
        : 1.0;

  const rawWait = ((peopleAhead * avgService) / activeCounters) * statusFactor;
  const predictedMinutes = Math.max(0, Math.round(rawWait));
  const now = payload.reference_time ? new Date(payload.reference_time) : new Date();
  const turnTime = new Date(now.getTime() + predictedMinutes * 60000);

  return {
    predicted_wait_minutes: predictedMinutes,
    raw_predicted_minutes: Number(rawWait.toFixed(2)),
    estimated_turn_time: turnTime.toISOString(),
    confidence: 82.0,
    mae: 2.4,
    model_version: 'fallback-mmc-v1',
    selected_model: 'DevelopmentFallbackQueueModel',
    is_synthetic_trained: false,
    fallback_used: true,
  };
}

export async function predictWaitTime(payload) {
  try {
    const { data } = await mlHttp.post('/predict/wait-time', payload);
    return { ...data, fallback_used: false };
  } catch (error) {
    console.warn(`[ML Client] predictWaitTime fallback used: ${error.message}`);
    return fallbackWaitPrediction(payload);
  }
}

export async function predictArrivalRecommendation(payload) {
  try {
    const { data } = await mlHttp.post('/predict/arrival-recommendation', payload);
    return { ...data, fallback_used: false };
  } catch (error) {
    console.warn(
      `[ML Client] predictArrivalRecommendation fallback used: ${error.message}`
    );
    const travel = Math.max(0, Number(payload.travel_time_minutes ?? 15));
    const buffer = Math.max(0, Number(payload.safety_buffer_minutes ?? 3));
    const activeCounters = Math.max(1, Number(payload.active_counters ?? 2));
    const avgService = Math.max(1, Number(payload.avg_service_time ?? 6));
    const peopleAhead = Math.max(0, Number(payload.people_ahead ?? 0));
    const mode = payload.simulation_mode || 'existing_token';

    const servedDuringTravel = (activeCounters / avgService) * travel;
    const queueAtArrival = Math.max(0, Math.round(peopleAhead - servedDuringTravel));
    const waitRes = fallbackWaitPrediction({
      ...payload,
      people_ahead: mode === 'walk_in' ? queueAtArrival : peopleAhead,
    });
    const now = new Date();
    const turnDt = new Date(waitRes.estimated_turn_time);
    const departureDt = new Date(turnDt.getTime() - (travel + buffer) * 60000);
    const leaveInMinutes = Math.round((departureDt.getTime() - now.getTime()) / 60000);

    return {
      predicted_wait_minutes: waitRes.predicted_wait_minutes,
      estimated_turn_time: turnDt.toISOString(),
      recommended_departure_time: departureDt.toISOString(),
      leave_in_minutes: leaveInMinutes,
      safety_buffer_minutes: buffer,
      travel_time_minutes: travel,
      queue_at_arrival: queueAtArrival,
      urgency:
        leaveInMinutes < -2
          ? 'already_late'
          : leaveInMinutes <= 5
            ? 'leave_now'
            : 'upcoming',
      recommendation_message:
        leaveInMinutes <= 0
          ? `Head out now (${travel} min travel) to reach before your turn.`
          : `Leave in ${leaveInMinutes} minutes to arrive right on time.`,
      confidence: waitRes.confidence,
      mae: waitRes.mae,
      model_version: waitRes.model_version,
      is_synthetic_trained: false,
      fallback_used: true,
    };
  }
}

export async function predictCrowdForecast(payload) {
  try {
    const { data } = await mlHttp.post('/predict/crowd-forecast', payload);
    return { ...data, fallback_used: false };
  } catch (error) {
    console.warn(`[ML Client] predictCrowdForecast fallback used: ${error.message}`);
    const category = payload.venue_category || 'Other';
    const curve = HOURLY_CURVES[category] || HOURLY_CURVES.Banks;
    const baseQueue = Math.max(2, Number(payload.baseline_queue_length ?? 6));
    const counters = Math.max(1, Number(payload.active_counters ?? 2));
    const avgService = Math.max(2, Number(payload.avg_service_time ?? 6));

    const slots = Object.entries(curve).map(([hrStr, mult]) => {
      const hour = Number(hrStr);
      const qSize = Math.max(1, Math.round(baseQueue * mult * 1.3));
      const waitMin = Math.round((qSize * avgService) / counters);
      const crowdLevel = waitMin <= 10 ? 'Low' : waitMin <= 20 ? 'Moderate' : 'Peak';
      const label = `${hour <= 12 ? hour : hour - 12} ${hour < 12 ? 'AM' : 'PM'}`;
      return {
        hour,
        label,
        predicted_queue_size: qSize,
        expected_wait_minutes: waitMin,
        crowd_level: crowdLevel,
        is_best_window: false,
      };
    });

    const best = slots.reduce((a, b) =>
      b.expected_wait_minutes < a.expected_wait_minutes ? b : a
    );
    best.is_best_window = true;

    return {
      target_date:
        payload.target_date || new Date().toISOString().split('T')[0],
      day_of_week: new Date().getDay(),
      venue_category: category,
      hourly_forecast: slots,
      best_time_to_visit: best,
      model_version: 'fallback-curve-v1',
      is_synthetic_trained: false,
      fallback_used: true,
    };
  }
}

export async function getModelPerformance() {
  try {
    const { data } = await mlHttp.get('/models/performance');
    return { ...data, fallback_used: false };
  } catch (error) {
    return {
      model_version: 'unavailable',
      selected_model: 'FastAPI ML Service Offline',
      metrics: { mae: null, rmse: null, r2: null },
      model_comparisons: [],
      fallback_used: true,
      error: error.message,
    };
  }
}

export async function retrainMlModel(historicalRecords) {
  const { data } = await mlHttp.post(
    '/models/train',
    { historical_records: historicalRecords },
    { timeout: 60000 }
  );
  return data;
}
