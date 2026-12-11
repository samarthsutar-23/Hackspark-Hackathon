import { Server } from 'socket.io';
import env from '../config/env.js';

let ioInstance = null;

export const initSocketServer = (httpServer) => {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('subscribe:venue', (venueId) => {
      if (venueId) socket.join(`venue:${venueId}`);
    });

    socket.on('unsubscribe:venue', (venueId) => {
      if (venueId) socket.leave(`venue:${venueId}`);
    });

    socket.on('subscribe:token', (tokenId) => {
      if (tokenId) socket.join(`token:${tokenId}`);
    });

    socket.on('unsubscribe:token', (tokenId) => {
      if (tokenId) socket.leave(`token:${tokenId}`);
    });

    socket.on('subscribe:user', (userId) => {
      if (userId) socket.join(`user:${userId}`);
    });

    socket.on('disconnect', (reason) => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  return ioInstance;
};

export const getIO = () => ioInstance;

export const emitVenueQueueUpdate = (venueId, payload) => {
  if (!ioInstance || !venueId) return;
  ioInstance.to(`venue:${venueId}`).emit('queue:updated', payload);
  ioInstance.emit('venue:summary_updated', payload);
};

export const emitTokenUpdate = (tokenId, payload) => {
  if (!ioInstance || !tokenId) return;
  ioInstance.to(`token:${tokenId}`).emit('token:updated', payload);
};

export const emitNotificationEvent = (userId, tokenId, notification) => {
  if (!ioInstance) return;
  if (userId) {
    ioInstance.to(`user:${userId}`).emit('notification:new', notification);
  }
  if (tokenId) {
    ioInstance.to(`token:${tokenId}`).emit('notification:new', notification);
  }
};
