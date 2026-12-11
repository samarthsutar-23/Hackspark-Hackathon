import { getDatabaseMode, getDatabaseStatus } from '../config/db.js';
import env from '../config/env.js';
import { getModelPerformance } from '../services/mlClient.service.js';

export const getHealth = async (_req, res) => {
  const mlStatus = await getModelPerformance();

  res.status(200).json({
    success: true,
    service: 'queuesense-ai-server',
    environment: env.nodeEnv,
    database: getDatabaseStatus(),
    databaseMode: getDatabaseMode(),
    mlService: mlStatus.fallback_used ? 'offline_fallback' : 'online',
    mlModelVersion: mlStatus.model_version,
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
};
