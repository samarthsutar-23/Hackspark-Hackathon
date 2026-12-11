import Booking from '../models/Booking.js';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import Queue from '../models/Queue.js';
import QueueHistory from '../models/QueueHistory.js';
import Token, { ACTIVE_TOKEN_STATUSES } from '../models/Token.js';
import Venue from '../models/Venue.js';
import {
  createAndEmitNotification,
  enrichTokenDetails,
  logPredictionAccuracy,
  recalculateQueueForDepartment,
} from '../services/queueEngine.service.js';
import { emitTokenUpdate, emitVenueQueueUpdate } from '../sockets/index.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getVenueQueue = asyncHandler(async (req, res) => {
  const { venueId } = req.params;
  const { departmentId } = req.query;

  const venue = await Venue.findById(venueId).lean();
  if (!venue) {
    throw new ApiError(404, 'Venue not found.');
  }

  const tokenQuery = {
    venueId,
    status: { $in: ACTIVE_TOKEN_STATUSES },
    ...(departmentId ? { departmentId } : {}),
  };

  const [departments, counters, queues, tokens] = await Promise.all([
    Department.find({ venueId }).lean(),
    Counter.find({ venueId }).sort({ counterNumber: 1 }).lean(),
    Queue.find({ venueId }).lean(),
    Token.find(tokenQuery)
      .populate('departmentId', 'name code avgServiceMinutes')
      .populate('counterId', 'name counterNumber assignedEmployeeName')
      .sort({ sequenceNumber: 1 })
      .lean(),
  ]);

  res.status(200).json({
    success: true,
    venue,
    departments,
    counters,
    queues,
    tokens,
  });
});

export const getQueueStatus = asyncHandler(async (req, res) => {
  const { venueId } = req.params;
  const [activeTokens, activeCounters, queues] = await Promise.all([
    Token.countDocuments({
      venueId,
      status: { $in: ['Booked', 'Waiting', 'Approaching', 'Called'] },
    }),
    Counter.countDocuments({ venueId, status: 'active' }),
    Queue.find({ venueId }).lean(),
  ]);

  res.status(200).json({
    success: true,
    venueId,
    waitingCount: activeTokens,
    activeCounters,
    queues,
  });
});

export const callNextToken = asyncHandler(async (req, res) => {
  const { venueId, departmentId, counterId } = req.body;

  const counter = await Counter.findOne({
    _id: counterId,
    venueId,
  });
  if (!counter) {
    throw new ApiError(404, 'Counter not found for this venue.');
  }
  if (counter.status !== 'active') {
    throw new ApiError(400, `${counter.name} is currently ${counter.status}.`);
  }

  // Complete any token currently in service at this counter automatically if requested
  if (counter.currentTokenId) {
    const previousToken = await Token.findById(counter.currentTokenId);
    if (previousToken && previousToken.status === 'In Service') {
      previousToken.status = 'Completed';
      previousToken.completedAt = new Date();
      await previousToken.save();
    }
  }

  const nextToken = await Token.findOne({
    venueId,
    departmentId: departmentId || counter.departmentId,
    status: { $in: ['Booked', 'Waiting', 'Approaching'] },
  }).sort({ sequenceNumber: 1 });

  if (!nextToken) {
    throw new ApiError(404, 'No waiting tokens left in this queue.');
  }

  const now = new Date();
  nextToken.status = 'Called';
  nextToken.counterId = counter._id;
  nextToken.calledAt = now;
  nextToken.serviceStartedAt = now;
  await nextToken.save();

  counter.currentTokenId = nextToken._id;
  await counter.save();

  await Queue.findByIdAndUpdate(nextToken.queueId, {
    currentNumber: nextToken.sequenceNumber,
  });

  await createAndEmitNotification({
    userId: nextToken.userId,
    tokenId: nextToken._id,
    venueId: nextToken.venueId,
    type: 'token_called',
    title: `Token ${nextToken.tokenNumber} Called!`,
    message: `Please proceed to ${counter.name}${counter.assignedEmployeeName ? ` (${counter.assignedEmployeeName})` : ''}.`,
    metadata: { counterName: counter.name, tokenNumber: nextToken.tokenNumber },
  });

  await recalculateQueueForDepartment(nextToken.venueId, nextToken.departmentId);
  const enriched = await enrichTokenDetails(nextToken);
  emitTokenUpdate(nextToken._id.toString(), enriched);

  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const completeToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const now = new Date();
  const actualWaitMinutes = Math.max(
    1,
    Math.round(
      ((token.calledAt || now).getTime() - token.bookedAt.getTime()) / 60000
    )
  );
  const actualServiceMinutes = Math.max(
    1,
    Math.round(
      (now.getTime() - (token.serviceStartedAt || token.calledAt || now).getTime()) /
        60000
    )
  );

  token.status = 'Completed';
  token.completedAt = now;
  await token.save();

  await Booking.findByIdAndUpdate(token.bookingId, { status: 'completed' });

  if (token.counterId) {
    await Counter.updateOne(
      { _id: token.counterId, currentTokenId: token._id },
      { currentTokenId: null }
    );
  }

  const [venue, department, activeCounters] = await Promise.all([
    Venue.findById(token.venueId).lean(),
    Department.findById(token.departmentId).lean(),
    Counter.countDocuments({
      venueId: token.venueId,
      departmentId: token.departmentId,
      status: 'active',
    }),
  ]);

  await QueueHistory.create({
    venueId: token.venueId,
    departmentId: token.departmentId,
    counterId: token.counterId,
    tokenId: token._id,
    queueLengthAtArrival: Math.max(1, token.sequenceNumber),
    peopleAheadAtArrival: Math.max(0, Math.round((token.estimatedWaitMinutes || 5) / 4)),
    activeCounters: Math.max(1, activeCounters),
    avgServiceMinutes: department?.avgServiceMinutes || 6,
    hourOfDay: token.bookedAt.getHours(),
    dayOfWeek: (token.bookedAt.getDay() + 6) % 7,
    venueCategory: venue?.category || 'Other',
    operationalStatus: 'normal',
    predictedWaitMinutes: token.estimatedWaitMinutes || actualWaitMinutes,
    actualWaitMinutes,
    actualServiceMinutes,
    recordedAt: now,
    isSynthetic: false,
  });

  await logPredictionAccuracy(token, actualWaitMinutes);
  await recalculateQueueForDepartment(token.venueId, token.departmentId);

  const enriched = await enrichTokenDetails(token);
  emitTokenUpdate(token._id.toString(), enriched);

  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const skipToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  token.status = 'No Show';
  await token.save();

  if (token.counterId) {
    await Counter.updateOne(
      { _id: token.counterId, currentTokenId: token._id },
      { currentTokenId: null }
    );
  }

  await recalculateQueueForDepartment(token.venueId, token.departmentId);
  const enriched = await enrichTokenDetails(token);
  emitTokenUpdate(token._id.toString(), enriched);

  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const transferToken = asyncHandler(async (req, res) => {
  const { counterId } = req.body;
  const token = await Token.findById(req.params.tokenId);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  const counter = await Counter.findOne({ _id: counterId, venueId: token.venueId });
  if (!counter) {
    throw new ApiError(404, 'Target counter not found at this venue.');
  }

  token.counterId = counter._id;
  await token.save();

  await createAndEmitNotification({
    userId: token.userId,
    tokenId: token._id,
    venueId: token.venueId,
    type: 'counter_assigned',
    title: `Counter Updated: ${counter.name}`,
    message: `Token ${token.tokenNumber} has been assigned to ${counter.name}.`,
  });

  const enriched = await enrichTokenDetails(token);
  emitTokenUpdate(token._id.toString(), enriched);
  emitVenueQueueUpdate(token.venueId.toString(), {
    venueId: token.venueId.toString(),
    tokenId: token._id.toString(),
  });

  res.status(200).json({
    success: true,
    token: enriched,
  });
});
