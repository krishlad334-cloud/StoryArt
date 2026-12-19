import { Server as HttpServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import { isAllowedCorsOrigin } from '../config/cors';
import { env } from '../config/env';
import { verifyAccessToken } from '../utils/jwt';

let ioInstance: SocketIOServer | null = null;

const parseCookieToken = (cookieHeader?: string): string | null => {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [key, ...rest] = part.trim().split('=');
    if (key === 'accessToken') {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
};

export const initSocketServer = (
  httpServer: HttpServer,
  onPlaceBid?: (payload: { auctionId: string; userId: string; amount: number }) => Promise<unknown>
): SocketIOServer => {
  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        callback(null, isAllowedCorsOrigin(origin, env.corsOrigins, env.isProd));
      },
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.use((socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        parseCookieToken(socket.handshake.headers.cookie);
      if (token) {
        const decoded = verifyAccessToken(token);
        socket.data.userId = decoded.userId;
        socket.data.role = decoded.role;
      }
    } catch {
      // Allow read-only guests in auction room; bidding still requires authenticated userId
    }
    next();
  });

  ioInstance.on('connection', (socket: Socket) => {
    if (socket.data.userId) {
      socket.join(`user:${socket.data.userId}`);
    }

    socket.on('auction:join', (auctionId: string) => {
      if (!auctionId || typeof auctionId !== 'string') return;
      const room = `auction:${auctionId}`;
      socket.join(room);
      const count = ioInstance?.sockets.adapter.rooms.get(room)?.size || 1;
      ioInstance?.to(room).emit('auction:viewer_count', { auctionId, count });
    });

    socket.on('auction:leave', (auctionId: string) => {
      if (!auctionId || typeof auctionId !== 'string') return;
      const room = `auction:${auctionId}`;
      socket.leave(room);
      const count = ioInstance?.sockets.adapter.rooms.get(room)?.size || 0;
      ioInstance?.to(room).emit('auction:viewer_count', { auctionId, count });
    });

    socket.on(
      'auction:place_bid',
      async (
        payload: { auctionId: string; amount: number },
        ack?: (response: { success: boolean; message?: string; data?: unknown }) => void
      ) => {
        try {
          if (!socket.data.userId) {
            ack?.({ success: false, message: 'Please log in to place a bid.' });
            return;
          }
          if (!onPlaceBid) {
            ack?.({ success: false, message: 'Bidding service unavailable.' });
            return;
          }
          const result = await onPlaceBid({
            auctionId: payload.auctionId,
            userId: socket.data.userId,
            amount: Number(payload.amount),
          });
          ack?.({ success: true, data: result });
        } catch (err) {
          ack?.({
            success: false,
            message: err instanceof Error ? err.message : 'Bid rejected',
          });
        }
      }
    );
  });

  return ioInstance;
};

export const getSocketServer = (): SocketIOServer | null => ioInstance;

export const emitToAuction = (auctionId: string, event: string, data: unknown): void => {
  ioInstance?.to(`auction:${auctionId}`).emit(event, data);
};

export const emitToUser = (userId: string, event: string, data: unknown): void => {
  ioInstance?.to(`user:${userId}`).emit(event, data);
};
