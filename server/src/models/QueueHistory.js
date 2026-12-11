import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const queueHistorySchema = new mongoose.Schema(
  {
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
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
    },
    tokenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
      default: null,
    },
    queueLengthAtArrival: { type: Number, required: true, min: 0 },
    peopleAheadAtArrival: { type: Number, required: true, min: 0 },
    activeCounters: { type: Number, required: true, min: 1 },
    avgServiceMinutes: { type: Number, required: true, min: 1 },
    hourOfDay: { type: Number, required: true, min: 0, max: 23 },
    dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
    venueCategory: { type: String, required: true },
    operationalStatus: {
      type: String,
      enum: ['normal', 'busy', 'delayed'],
      default: 'normal',
    },
    predictedWaitMinutes: { type: Number, required: true, min: 0 },
    actualWaitMinutes: { type: Number, required: true, min: 0 },
    actualServiceMinutes: { type: Number, default: 6, min: 1 },
    recordedAt: { type: Date, default: Date.now, index: true },
    isSynthetic: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const QueueHistory = withMemoryFallback(mongoose.model('QueueHistory', queueHistorySchema));
export default QueueHistory;
