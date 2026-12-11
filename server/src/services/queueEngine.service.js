import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import Notification from '../models/Notification.js';
import PredictionHistory from '../models/PredictionHistory.js';
import Queue from '../models/Queue.js';
import Token, { ACTIVE_TOKEN_STATUSES } from '../models/Token.js';
import Venue from '../models/Venue.js';
import {
  emitNotificationEvent,
  emitTokenUpdate,
  emitVenueQueueUpdate,
} from '../sockets/index.js';
import {
  predictArrivalRecommendation,
  predictWaitTime,
} from './mlClient.service.js';

export async function createAndEmitNotification({
  userId = null,
  tokenId = null,
  venueId = null,
  type,
  title,
  message,
  metadata = {},
}) {
  const notification = await Notification.create({
    userId,
    tokenId,
    venueId,
    type,
    title,
    message,
    metadata,
  });

  emitNotificationEvent(
    userId ? userId.toString() : null,
    tokenId ? tokenId.toString() : null,
    notification
  );

  return notification;
}

export async function enrichTokenDetails(tokenDoc) {
  if (!tokenDoc) return null;
  const token = tokenDoc.toObject ? tokenDoc.toObject() : tokenDoc;

  const [venue, department, counter, queue, aheadTokens] = await Promise.all([
    Venue.findById(token.venueId).lean(),
    Department.findById(token.departmentId).lean(),
    token.counterId ? Counter.findById(token.counterId).lean() : null,
    Queue.findById(token.queueId).lean(),
    Token.find({
      venueId: token.venueId,
      departmentId: token.departmentId,
      status: { $in: ['Booked', 'Waiting', 'Approaching', 'Called'] },
      sequenceNumber: { $lt: token.sequenceNumber },
    })
      .sort({ sequenceNumber: 1 })
      .select('tokenNumber sequenceNumber status')
      .lean(),
  ]);

  const activeCountersCount = await Counter.countDocuments({
    venueId: token.venueId,
    departmentId: token.departmentId,
    status: 'active',
  });

  const peopleAhead = aheadTokens.length;
  const travelMinutes = token.travelTimeMinutes ?? 15;
  const safetyBuffer = venue?.safetyBufferMinutes ?? 3;

  const arrivalSim = await predictArrivalRecommendation({
    people_ahead: peopleAhead,
    avg_service_time: department?.avgServiceMinutes || queue?.avgServiceMinutes || 6,
    active_counters: Math.max(1, activeCountersCount),
    historical_service_duration: department?.avgServiceMinutes || 6,
    current_queue_length: peopleAhead + 1,
    venue_category: venue?.category || 'Other',
    operational_status:
      queue?.operationalStatus === 'paused'
        ? 'delayed'
        : queue?.operationalStatus || 'normal',
    travel_time_minutes: travelMinutes,
    safety_buffer_minutes: safetyBuffer,
    simulation_mode: 'existing_token',
  });

  return {
    ...token,
    venue,
    department,
    counter,
    queue,
    activeCountersCount: Math.max(1, activeCountersCount),
    peopleAhead,
    tokensAhead: aheadTokens.map((t) => ({
      tokenNumber: t.tokenNumber,
      sequenceNumber: t.sequenceNumber,
      status: t.status,
    })),
    arrivalRecommendation: arrivalSim,
  };
}

export async function recalculateQueueForDepartment(venueId, departmentId) {
  const [venue, department, queue, activeCountersCount, activeTokens] =
    await Promise.all([
      Venue.findById(venueId).lean(),
      Department.findById(departmentId).lean(),
      Queue.findOne({ venueId, departmentId }),
      Counter.countDocuments({ venueId, departmentId, status: 'active' }),
      Token.find({
        venueId,
        departmentId,
        status: { $in: ['Booked', 'Waiting', 'Approaching'] },
      }).sort({ sequenceNumber: 1 }),
    ]);

  if (!venue || !department || !queue) return [];

  const counters = Math.max(1, activeCountersCount);
  const now = new Date();
  const safetyBuffer = venue.safetyBufferMinutes ?? 3;
  const opStatus =
    queue.operationalStatus === 'paused' ? 'delayed' : queue.operationalStatus;

  const updatedTokens = [];

  for (let i = 0; i < activeTokens.length; i++) {
    const token = activeTokens[i];
    const peopleAhead = i;

    const prediction = await predictWaitTime({
      people_ahead: peopleAhead,
      avg_service_time: department.avgServiceMinutes,
      active_counters: counters,
      historical_service_duration: queue.avgServiceMinutes,
      current_queue_length: activeTokens.length,
      hour_of_day: now.getHours(),
      day_of_week: (now.getDay() + 6) % 7,
      venue_category: venue.category,
      operational_status: opStatus,
    });

    const waitMinutes =
      prediction.predicted_wait_minutes + (queue.delayMinutes || 0);
    const turnTime = new Date(now.getTime() + waitMinutes * 60000);
    const departureTime = new Date(
      turnTime.getTime() - ((token.travelTimeMinutes || 15) + safetyBuffer) * 60000
    );

    const prevStatus = token.status;
    let nextStatus = token.status;
    if (peopleAhead <= 3 && ['Booked', 'Waiting'].includes(token.status)) {
      nextStatus = 'Approaching';
    }

    token.estimatedWaitMinutes = waitMinutes;
    token.predictedTurnTime = turnTime;
    token.predictionConfidence = prediction.confidence;
    token.predictionMae = prediction.mae;
    token.modelVersion = prediction.model_version;
    token.recommendedDepartureTime = departureTime;
    token.status = nextStatus;
    await token.save();

    if (prevStatus !== 'Approaching' && nextStatus === 'Approaching') {
      await createAndEmitNotification({
        userId: token.userId,
        tokenId: token._id,
        venueId: token.venueId,
        type: 'token_approaching',
        title: `Token ${token.tokenNumber} Approaching`,
        message: `Only ${peopleAhead} ${peopleAhead === 1 ? 'person' : 'people'} ahead of you at ${venue.name}. Estimated wait: ${waitMinutes} min.`,
        metadata: { tokenNumber: token.tokenNumber, waitMinutes },
      });
    }

    const leaveInMin = Math.round((departureTime.getTime() - now.getTime()) / 60000);
    if (leaveInMin >= 0 && leaveInMin <= 5 && nextStatus === 'Approaching') {
      const existingDepartureAlert = await Notification.findOne({
        tokenId: token._id,
        type: 'departure_alert',
      }).lean();

      if (!existingDepartureAlert) {
        await createAndEmitNotification({
          userId: token.userId,
          tokenId: token._id,
          venueId: token.venueId,
          type: 'departure_alert',
          title: 'Smart Turn Alert: Time to Leave',
          message:
            leaveInMin <= 0
              ? `Leave now for ${venue.name} to reach right as your turn arrives.`
              : `Leave in ${leaveInMin} min to arrive at ${venue.name} right on time.`,
          metadata: { leaveInMin, tokenNumber: token.tokenNumber },
        });
      }
    }

    const enriched = await enrichTokenDetails(token);
    emitTokenUpdate(token._id.toString(), enriched);
    updatedTokens.push(enriched);
  }

  emitVenueQueueUpdate(venueId.toString(), {
    venueId: venueId.toString(),
    departmentId: departmentId.toString(),
    activeCount: activeTokens.length,
    updatedAt: new Date().toISOString(),
  });

  return updatedTokens;
}

export async function logPredictionAccuracy(token, actualWaitMinutes) {
  if (!token) return;
  const predicted = token.estimatedWaitMinutes ?? actualWaitMinutes;
  await PredictionHistory.create({
    tokenId: token._id,
    venueId: token.venueId,
    departmentId: token.departmentId,
    predictedWaitMinutes: predicted,
    actualWaitMinutes,
    absoluteError: Math.abs(predicted - actualWaitMinutes),
    confidence: token.predictionConfidence,
    modelVersion: token.modelVersion || 'unknown',
  });
}

export { ACTIVE_TOKEN_STATUSES };
