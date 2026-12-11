import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

const signAccessToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

const sanitizeUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  assignedVenueId: user.assignedVenueId,
  defaultTravelMinutes: user.defaultTravelMinutes,
  notificationPreferences: user.notificationPreferences,
  createdAt: user.createdAt,
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, defaultTravelMinutes } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    phone: phone || '',
    passwordHash,
    role: 'user',
    defaultTravelMinutes: defaultTravelMinutes || 15,
  });

  const token = signAccessToken(user);
  res.status(201).json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+passwordHash'
  );
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signAccessToken(user);
  res.status(200).json({
    success: true,
    token,
    user: sanitizeUser(user),
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, defaultTravelMinutes, notificationPreferences } =
    req.body;

  if (name) req.user.name = name;
  if (phone !== undefined) req.user.phone = phone;
  if (defaultTravelMinutes !== undefined) {
    req.user.defaultTravelMinutes = defaultTravelMinutes;
  }
  if (notificationPreferences) {
    const currentPrefs =
      typeof req.user.notificationPreferences?.toObject === 'function'
        ? req.user.notificationPreferences.toObject()
        : req.user.notificationPreferences || {};
    req.user.notificationPreferences = {
      ...currentPrefs,
      ...notificationPreferences,
    };
  }

  await req.user.save();
  res.status(200).json({
    success: true,
    user: sanitizeUser(req.user),
  });
});
