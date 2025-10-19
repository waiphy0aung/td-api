import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verify } from 'jsonwebtoken';
import { config } from '../../config';
import { logger } from '../logger';
import { SocketEvent } from './events';
import { getPrisma } from '../database/prisma';

let io: Server;

export const initSocketIO = (httpServer: HttpServer): Server => {
  io = new Server(httpServer, {
    cors: {
      origin: config.allowedOrigins,
      credentials: true,
    },
    path: '/realtime/',
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    try {
      const decoded = verify(token, config.jwtAccessSecret) as { userId: string };
      socket.data.userId = decoded.userId;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket: Socket) => {
    const userId = socket.data.userId;
    logger.info('Client connected', { socketId: socket.id, userId });

    socket.join(`user:${userId}`);

    // Join role-based room for admins
    try {
      const prisma = getPrisma();
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { role: true },
      });
      if (user?.role === 'ADMIN') {
        socket.join('role:ADMIN');
        logger.info('Admin joined admin room', { userId, room: 'role:ADMIN' });
      }
    } catch (err: any) {
      logger.warn('Failed to join role room', { userId, error: err?.message });
    }

    socket.on('disconnect', () => {
      logger.info('Client disconnected', { socketId: socket.id, userId });
    });
  });

  logger.info('Socket.IO initialized');
  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

export const emitToAll = (event: SocketEvent): void => {
  if (!io) {
    logger.debug('Socket.IO not initialized; skipping broadcast', {
      event: event.type,
    });
    return;
  }
  io.emit(event.type, event.payload);
  logger.debug('Emitted to all', { event: event.type });
};

export const emitToUser = (userId: string, event: SocketEvent): void => {
  if (!io) {
    logger.debug('Socket.IO not initialized; skipping user emit', {
      userId,
      event: event.type,
    });
    return;
  }
  io.to(`user:${userId}`).emit(event.type, event.payload);
  logger.debug('Emitted to user', { userId, event: event.type });
};

export const emitToAdmin = (event: SocketEvent): void => {
  if (!io) {
    logger.debug('Socket.IO not initialized; skipping admin emit', {
      event: event.type,
    });
    return;
  }
  io.to('role:ADMIN').emit(event.type, event.payload);
  logger.debug('Emitted to admins', { event: event.type });
};
