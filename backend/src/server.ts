import http from 'http';
import { createApp } from './app';
import { connectDatabase, disconnectDatabase } from './config/database';
import { env, integrationStatus } from './config/env';
import { closeRedis } from './config/redis';
import { startBackgroundWorkers, stopBackgroundWorkers } from './jobs/queueService';
import { ensureInitialAdmin, ensureNormalizedUserMobiles } from './services/adminBootstrapService';
import { placeBid } from './services/auctionService';
import { initSocketServer } from './sockets';

const bootstrap = async () => {
  await connectDatabase();
  await ensureInitialAdmin();

  const app = createApp();
  const httpServer = http.createServer(app);

  initSocketServer(httpServer, async ({ auctionId, userId, amount }) => {
    return placeBid({ auctionId, userId, amount });
  });

  httpServer.on('error', async (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[Server] Port ${env.port} is already in use. Stop the process using port ${env.port} or change PORT in backend/.env.`
      );
    } else {
      console.error('[Server] HTTP server error:', err);
    }
    await stopBackgroundWorkers();
    await closeRedis();
    await disconnectDatabase();
    process.exit(1);
  });

  httpServer.listen(env.port, env.host, () => {
    console.log(
      `[Server] STORY ART API & Socket.IO listening on http://${env.host}:${env.port} (${env.nodeEnv})`
    );
    if (!env.isTest) {
      console.info(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          level: 'info',
          event: 'startup_readiness',
          nodeEnv: env.nodeEnv,
          frontendUrl: env.frontendUrl,
          mediaProvider: integrationStatus.mediaProvider,
          redisConfigured: integrationStatus.redisConfigured,
          razorpayMode: integrationStatus.razorpayMode,
          razorpayWebhookConfigured: integrationStatus.razorpayWebhookConfigured,
          shiprocketConfigured: integrationStatus.shiprocketConfigured,
          emailConfigured: integrationStatus.emailConfigured,
          smsConfigured: integrationStatus.smsConfigured,
        })
      );
      if (env.isProd) {
        if (integrationStatus.mediaProvider === 'local_fallback') {
          console.warn(
            '[Config] Warning: GCS/Cloudinary is not configured in production; local disk uploads are ephemeral across container restarts.'
          );
        }
        if (integrationStatus.razorpayConfigured && !integrationStatus.razorpayWebhookConfigured) {
          console.warn(
            '[Config] Warning: RAZORPAY_WEBHOOK_SECRET is unset; async webhook confirmation is disabled.'
          );
        }
      }
    }
  });

  void ensureNormalizedUserMobiles().catch((err) => {
    console.warn('[Auth] Background mobile normalization warning:', err);
  });
  void startBackgroundWorkers().catch((err) => {
    console.warn('[Jobs] Background worker startup warning:', err);
  });

  const shutdown = async (signal: string) => {
    console.log(`[Server] Received ${signal}. Shutting down gracefully...`);
    await stopBackgroundWorkers();
    await closeRedis();
    httpServer.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
};

bootstrap().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
