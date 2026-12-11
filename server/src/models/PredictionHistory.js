import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const predictionHistorySchema = new mongoose.Schema(
  {
    tokenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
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
      default: null,
    },
    predictedWaitMinutes: {
      type: Number,
      required: true,
    },
    actualWaitMinutes: {
      type: Number,
      default: null,
    },
    absoluteError: {
      type: Number,
      default: null,
    },
    confidence: {
      type: Number,
      default: null,
    },
    modelVersion: {
      type: String,
      default: '',
    },
    featuresSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

const PredictionHistory = withMemoryFallback(
  mongoose.model('PredictionHistory', predictionHistorySchema)
);
export default PredictionHistory;
