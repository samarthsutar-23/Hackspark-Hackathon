import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const bookingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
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
    preferredDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    partySize: {
      type: Number,
      default: 1,
      min: 1,
      max: 20,
    },
    travelTimeMinutes: {
      type: Number,
      default: 15,
      min: 0,
      max: 240,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 400,
    },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled', 'completed'],
      default: 'confirmed',
    },
  },
  { timestamps: true }
);

const Booking = withMemoryFallback(mongoose.model('Booking', bookingSchema));
export default Booking;
