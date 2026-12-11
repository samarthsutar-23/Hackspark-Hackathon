import Booking from '../models/Booking.js';
import Counter from '../models/Counter.js';
import Department from '../models/Department.js';
import Queue from '../models/Queue.js';
import Token, { ACTIVE_TOKEN_STATUSES } from '../models/Token.js';
import Venue from '../models/Venue.js';
import {
  createAndEmitNotification,
  enrichTokenDetails,
  recalculateQueueForDepartment,
} from '../services/queueEngine.service.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const bookToken = asyncHandler(async (req, res) => {
  const {
    customerName,
    contactInfo,
    venueId,
    departmentId,
    preferredDate,
    partySize,
    travelTimeMinutes,
    notes,
  } = req.body;

  const [venue, department] = await Promise.all([
    Venue.findById(venueId),
    Department.findOne({ _id: departmentId, venueId }),
  ]);

  if (!venue || !venue.isActive) {
    throw new ApiError(404, 'Selected venue was not found or is inactive.');
  }
  if (!department || !department.isActive) {
    throw new ApiError(404, 'Selected department was not found for this venue.');
  }

  // Prevent duplicate active bookings for the same customer contact/user at the same department
  const duplicateQuery = {
    venueId: venue._id,
    departmentId: department._id,
    status: { $in: ACTIVE_TOKEN_STATUSES },
    ...(req.user
      ? { $or: [{ userId: req.user._id }, { contactInfo }] }
      : { contactInfo }),
  };

  const existingActive = await Token.findOne(duplicateQuery).lean();
  if (existingActive) {
    throw new ApiError(
      409,
      `You already have an active token (${existingActive.tokenNumber}) for ${department.name} at ${venue.name}.`
    );
  }

  let queue = await Queue.findOne({ venueId: venue._id, departmentId: department._id });
  if (!queue) {
    queue = await Queue.create({
      venueId: venue._id,
      departmentId: department._id,
      avgServiceMinutes: department.avgServiceMinutes,
    });
  }

  const nextSeq = queue.lastIssuedNumber + 1;
  queue.lastIssuedNumber = nextSeq;
  await queue.save();

  const tokenNumber = `#${department.code}-${String(nextSeq).padStart(3, '0')}`;
  const travelMin = travelTimeMinutes ?? req.user?.defaultTravelMinutes ?? 15;

  const booking = await Booking.create({
    userId: req.user?._id || null,
    customerName,
    contactInfo,
    venueId: venue._id,
    departmentId: department._id,
    preferredDate: preferredDate ? new Date(preferredDate) : new Date(),
    partySize: partySize || 1,
    travelTimeMinutes: travelMin,
    notes: notes || '',
    status: 'confirmed',
  });

  const activeCounter = await Counter.findOne({
    venueId: venue._id,
    departmentId: department._id,
    status: 'active',
  }).sort({ counterNumber: 1 });

  const token = await Token.create({
    tokenNumber,
    sequenceNumber: nextSeq,
    bookingId: booking._id,
    userId: req.user?._id || null,
    venueId: venue._id,
    departmentId: department._id,
    queueId: queue._id,
    counterId: activeCounter?._id || null,
    customerName,
    contactInfo,
    queueType: queue.queueType,
    partySize: partySize || 1,
    status: 'Waiting',
    bookedAt: new Date(),
    travelTimeMinutes: travelMin,
    notes: notes || '',
    qrPayload: JSON.stringify({
      tokenNumber,
      bookingId: booking._id.toString(),
      venueId: venue._id.toString(),
      departmentId: department._id.toString(),
    }),
  });

  await recalculateQueueForDepartment(venue._id, department._id);
  const refreshedToken = await Token.findById(token._id);
  const enriched = await enrichTokenDetails(refreshedToken);

  await createAndEmitNotification({
    userId: req.user?._id || null,
    tokenId: token._id,
    venueId: venue._id,
    type: 'booking_confirmed',
    title: `Token ${tokenNumber} Confirmed`,
    message: `Booked for ${department.name} at ${venue.name}. Estimated wait: ${enriched.estimatedWaitMinutes} min.`,
    metadata: { tokenNumber, venueName: venue.name },
  });

  res.status(201).json({
    success: true,
    token: enriched,
  });
});

export const getMyTokens = asyncHandler(async (req, res) => {
  let query;
  if (req.user) {
    query = {
      $or: [
        { userId: req.user._id },
        ...(req.user.phone ? [{ contactInfo: req.user.phone }] : []),
      ],
    };
  } else if (req.query.contactInfo) {
    query = { contactInfo: req.query.contactInfo };
  } else {
    // Public demo convenience: return recent tokens if not signed in
    query = { tokenNumber: '#A-042' };
  }

  const tokens = await Token.find(query).sort({ createdAt: -1 }).limit(30);
  const enriched = await Promise.all(tokens.map((t) => enrichTokenDetails(t)));

  res.status(200).json({
    success: true,
    count: enriched.length,
    tokens: enriched,
  });
});

export const getTokenById = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Virtual token not found.');
  }

  const enriched = await enrichTokenDetails(token);
  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const lookupToken = asyncHandler(async (req, res) => {
  const rawNumber = decodeURIComponent(req.params.tokenNumber).trim();
  const normalized = rawNumber.startsWith('#') ? rawNumber : `#${rawNumber}`;
  const token = await Token.findOne({ tokenNumber: normalized }).sort({
    createdAt: -1,
  });
  if (!token) {
    throw new ApiError(404, `Token ${normalized} was not found.`);
  }

  const enriched = await enrichTokenDetails(token);
  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const cancelToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  if (
    req.user &&
    req.user.role === 'user' &&
    token.userId &&
    token.userId.toString() !== req.user._id.toString()
  ) {
    throw new ApiError(403, 'You can only cancel your own tokens.');
  }

  if (['Completed', 'Cancelled'].includes(token.status)) {
    throw new ApiError(400, `Token is already ${token.status}.`);
  }

  token.status = 'Cancelled';
  await token.save();

  await Booking.findByIdAndUpdate(token.bookingId, { status: 'cancelled' });
  await recalculateQueueForDepartment(token.venueId, token.departmentId);

  await createAndEmitNotification({
    userId: token.userId,
    tokenId: token._id,
    venueId: token.venueId,
    type: 'booking_cancelled',
    title: `Token ${token.tokenNumber} Cancelled`,
    message: `Your virtual token ${token.tokenNumber} has been cancelled.`,
  });

  const enriched = await enrichTokenDetails(token);
  res.status(200).json({
    success: true,
    token: enriched,
  });
});

export const rescheduleToken = asyncHandler(async (req, res) => {
  const token = await Token.findById(req.params.id);
  if (!token) {
    throw new ApiError(404, 'Token not found.');
  }

  if (!ACTIVE_TOKEN_STATUSES.includes(token.status)) {
    throw new ApiError(400, `Cannot reschedule a ${token.status} token.`);
  }

  const queue = await Queue.findById(token.queueId);
  if (!queue) {
    throw new ApiError(404, 'Queue not found.');
  }

  // Move token to the end of the queue with a fresh sequence number (or update travel time)
  const { travelTimeMinutes, preferredDate } = req.body;
  const nextSeq = queue.lastIssuedNumber + 1;
  queue.lastIssuedNumber = nextSeq;
  await queue.save();

  token.sequenceNumber = nextSeq;
  token.status = 'Waiting';
  token.rescheduledCount += 1;
  if (travelTimeMinutes !== undefined) {
    token.travelTimeMinutes = travelTimeMinutes;
  }
  await token.save();

  if (preferredDate) {
    await Booking.findByIdAndUpdate(token.bookingId, {
      preferredDate: new Date(preferredDate),
      ...(travelTimeMinutes !== undefined ? { travelTimeMinutes } : {}),
    });
  }

  await recalculateQueueForDepartment(token.venueId, token.departmentId);
  const refreshed = await Token.findById(token._id);
  const enriched = await enrichTokenDetails(refreshed);

  await createAndEmitNotification({
    userId: token.userId,
    tokenId: token._id,
    venueId: token.venueId,
    type: 'booking_rescheduled',
    title: `Token ${token.tokenNumber} Rescheduled`,
    message: `Moved further back in queue. New estimated wait: ${enriched.estimatedWaitMinutes} min.`,
  });

  res.status(200).json({
    success: true,
    token: enriched,
  });
});
