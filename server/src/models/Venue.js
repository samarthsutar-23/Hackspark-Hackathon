import mongoose from 'mongoose';
import { withMemoryFallback } from '../utils/modelAdapter.js';

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      enum: [
        'Hospitals',
        'Banks',
        'Restaurants',
        'College Offices',
        'Government',
        'Other',
      ],
      index: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 500,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    distanceKm: {
      type: Number,
      default: 3.2,
      min: 0.1,
    },
    coordinates: {
      lat: { type: Number, default: 18.5204 },
      lng: { type: Number, default: 73.8567 },
    },
    operatingHours: {
      open: { type: String, default: '09:00' },
      close: { type: String, default: '19:00' },
    },
    safetyBufferMinutes: {
      type: Number,
      default: 3,
      min: 0,
      max: 30,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDemo: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

venueSchema.index({ name: 'text', address: 'text', city: 'text' });

const Venue = withMemoryFallback(mongoose.model('Venue', venueSchema));
export default Venue;
