import http from 'node:http';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import env from './config/env.js';
import { seedDemoData } from './services/seed.service.js';
import { initSocketServer } from './sockets/index.js';

const httpServer = http.createServer(app);
initSocketServer(httpServer);

const startServer = async () => {
  const conn = await connectDatabase();
  if (conn) {
    await seedDemoData();
  }

  httpServer.listen(env.port, () => {
    console.log(
      `[Server] QueueSense AI API running in ${env.nodeEnv} mode on http://localhost:${env.port}`
    );
  });
};

const shutdown = async (signal) => {
  console.log(`\n[Server] Received ${signal}. Shutting down gracefully...`);
  httpServer.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
