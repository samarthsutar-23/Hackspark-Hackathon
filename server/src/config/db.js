import mongoose from 'mongoose';
import env from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let databaseMode = 'disconnected';

export const getDatabaseStatus = () => {
  if (databaseMode === 'in_memory_fallback') {
    return 'in_memory_fallback';
  }
  return READY_STATE_LABELS[mongoose.connection.readyState] || 'unknown';
};

export const getDatabaseMode = () => databaseMode;

export const isPrimaryDbConnected = () =>
  mongoose.connection.readyState === 1;

export const connectDatabase = async () => {
  try {
    const conn = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 3000,
    });
    databaseMode = 'primary';
    console.log(`[DB] MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`[DB] Primary MongoDB connection failed: ${error.message}`);

    if (env.nodeEnv !== 'production' && env.enableInMemoryDbFallback) {
      databaseMode = 'in_memory_fallback';
      console.warn(
        '[DB] Using clearly labeled in-memory development store fallback. Configure a running MongoDB or Atlas URI in server/.env for persistent storage.'
      );
      return { fallback: true };
    }

    databaseMode = 'disconnected';
    return null;
  }
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[DB] MongoDB disconnected');
  }
  databaseMode = 'disconnected';
};
