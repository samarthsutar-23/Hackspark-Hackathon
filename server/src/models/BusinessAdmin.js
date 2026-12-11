import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const businessAdminSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'Queue Administrator',
    },
    permissions: {
      manageCounters: { type: Boolean, default: true },
      manageQueue: { type: Boolean, default: true },
      viewAnalytics: { type: Boolean, default: true },
      manageStaff: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const BusinessAdmin = withMemoryFallback(mongoose.model('BusinessAdmin', businessAdminSchema));
export default BusinessAdmin;
