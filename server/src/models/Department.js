import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const departmentSchema = new mongoose.Schema(
  {
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      maxlength: 6,
    },
    description: {
      type: String,
      default: '',
    },
    avgServiceMinutes: {
      type: Number,
      required: true,
      default: 6,
      min: 1,
      max: 120,
    },
    maxCapacity: {
      type: Number,
      default: 80,
      min: 5,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

departmentSchema.index({ venueId: 1, code: 1 }, { unique: true });

const Department = withMemoryFallback(mongoose.model('Department', departmentSchema));
export default Department;
