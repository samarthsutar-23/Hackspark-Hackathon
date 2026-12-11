import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  phone: z.string().trim().max(30).optional().default(''),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  defaultTravelMinutes: z.coerce.number().min(1).max(180).optional().default(15),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  defaultTravelMinutes: z.coerce.number().min(1).max(180).optional(),
  notificationPreferences: z
    .object({
      inApp: z.boolean().optional(),
      departureAlert: z.boolean().optional(),
      delayAlert: z.boolean().optional(),
      emailEnabled: z.boolean().optional(),
      smsEnabled: z.boolean().optional(),
    })
    .optional(),
});

export const bookTokenSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required').max(100),
  contactInfo: z
    .string()
    .trim()
    .min(5, 'Phone number or email is required')
    .max(120),
  venueId: z.string().min(1, 'Venue is required'),
  departmentId: z.string().min(1, 'Department or service is required'),
  preferredDate: z.string().optional(),
  partySize: z.coerce.number().int().min(1).max(20).optional().default(1),
  travelTimeMinutes: z.coerce.number().int().min(0).max(240).optional().default(15),
  notes: z.string().trim().max(400).optional().default(''),
});

export const rescheduleTokenSchema = z.object({
  travelTimeMinutes: z.coerce.number().int().min(0).max(240).optional(),
  preferredDate: z.string().optional(),
});

export const callNextSchema = z.object({
  venueId: z.string().min(1, 'Venue ID is required'),
  departmentId: z.string().optional(),
  counterId: z.string().min(1, 'Counter ID is required'),
});

export const transferTokenSchema = z.object({
  counterId: z.string().min(1, 'Target counter ID is required'),
});

export const createCounterSchema = z.object({
  venueId: z.string().min(1),
  departmentId: z.string().min(1),
  name: z.string().trim().min(2).max(80),
  counterNumber: z.coerce.number().int().min(1).max(100),
  assignedEmployeeName: z.string().trim().max(100).optional().default(''),
  serviceCategories: z.array(z.string()).optional().default([]),
});

export const updateCounterSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  status: z.enum(['active', 'paused', 'inactive']).optional(),
  assignedEmployeeName: z.string().trim().max(100).optional(),
  serviceCategories: z.array(z.string()).optional(),
  departmentId: z.string().optional(),
});
