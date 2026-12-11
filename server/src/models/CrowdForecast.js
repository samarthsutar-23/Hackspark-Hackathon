import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const crowdForecastSchema = new mongoose.Schema(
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
      default: null,
    },
    targetDate: {
      type: String,
      required: true,
      index: true,
    },
    hour: {
      type: Number,
      required: true,
      min: 0,
      max: 23,
    },
    predictedQueueSize: {
      type: Number,
      required: true,
      min: 0,
    },
    expectedWaitMinutes: {
      type: Number,
      required: true,
      min: 0,
    },
    crowdLevel: {
      type: String,
      enum: ['Low', 'Moderate', 'Peak'],
      required: true,
    },
    isBestWindow: {
      type: Boolean,
      default: false,
    },
    modelVersion: {
      type: String,
      default: 'unknown',
    },
  },
  { timestamps: true }
);

crowdForecastSchema.index(
  { venueId: 1, targetDate: 1, hour: 1 },
  { unique: true }
);

const CrowdForecast = withMemoryFallback(mongoose.model('CrowdForecast', crowdForecastSchema));
export default CrowdForecast;
