import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'employee', 'admin'],
      default: 'user',
      index: true,
    },
    assignedVenueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      default: null,
    },
    defaultTravelMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 180,
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      departureAlert: { type: Boolean, default: true },
      delayAlert: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: false },
      smsEnabled: { type: Boolean, default: false },
    },
  },
  { timestamps: true }
);

const User = withMemoryFallback(mongoose.model('User', userSchema));
export default User;
