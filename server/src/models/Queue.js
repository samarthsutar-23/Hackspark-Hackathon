import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const queueSchema = new mongoose.Schema(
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
      index: true,
    },
    queueType: {
      type: String,
      enum: ['Standard', 'Priority', 'Express'],
      default: 'Standard',
    },
    currentNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastIssuedNumber: {
      type: Number,
      default: 0,
      min: 0,
    },
    avgServiceMinutes: {
      type: Number,
      default: 6,
      min: 1,
    },
    operationalStatus: {
      type: String,
      enum: ['normal', 'busy', 'delayed', 'paused'],
      default: 'normal',
    },
    delayMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

queueSchema.index({ venueId: 1, departmentId: 1 }, { unique: true });

const Queue = withMemoryFallback(mongoose.model('Queue', queueSchema));
export default Queue;
