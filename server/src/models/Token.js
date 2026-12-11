import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

export const TOKEN_STATUSES = [
  'Booked',
  'Waiting',
  'Approaching',
  'Called',
  'In Service',
  'Completed',
  'Cancelled',
  'No Show',
];

export const ACTIVE_TOKEN_STATUSES = [
  'Booked',
  'Waiting',
  'Approaching',
  'Called',
  'In Service',
];

const tokenSchema = new mongoose.Schema(
  {
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: true,
      index: true,
    },
    queueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Queue',
      required: true,
      index: true,
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    contactInfo: {
      type: String,
      required: true,
      trim: true,
    },
    queueType: {
      type: String,
      enum: ['Standard', 'Priority', 'Express'],
      default: 'Standard',
    },
    partySize: {
      type: Number,
      default: 1,
      min: 1,
    },
    status: {
      type: String,
      enum: TOKEN_STATUSES,
      default: 'Waiting',
      index: true,
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    serviceStartedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    travelTimeMinutes: {
      type: Number,
      default: 15,
      min: 0,
    },
    estimatedWaitMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    predictedTurnTime: {
      type: Date,
      default: null,
    },
    predictionConfidence: {
      type: Number,
      default: null,
    },
    predictionMae: {
      type: Number,
      default: null,
    },
    modelVersion: {
      type: String,
      default: '',
    },
    recommendedDepartureTime: {
      type: Date,
      default: null,
    },
    qrPayload: {
      type: String,
      required: true,
    },
    rescheduledCount: {
      type: Number,
      default: 0,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

tokenSchema.index({ venueId: 1, departmentId: 1, status: 1, sequenceNumber: 1 });
tokenSchema.index({ venueId: 1, tokenNumber: 1 }, { unique: true });

const Token = withMemoryFallback(mongoose.model('Token', tokenSchema));
export default Token;
