import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const counterSchema = new mongoose.Schema(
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
    name: {
      type: String,
      required: true,
      trim: true,
    },
    counterNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    assignedEmployeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedEmployeeName: {
      type: String,
      default: '',
      trim: true,
    },
    serviceCategories: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'inactive'],
      default: 'active',
      index: true,
    },
    currentTokenId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Token',
      default: null,
    },
  },
  { timestamps: true }
);

counterSchema.index({ venueId: 1, counterNumber: 1 }, { unique: true });

const Counter = withMemoryFallback(mongoose.model('Counter', counterSchema));
export default Counter;
