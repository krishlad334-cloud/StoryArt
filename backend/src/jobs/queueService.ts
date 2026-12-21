import { Queue, Worker } from 'bullmq';
import { getRedisClient, initRedis, isRedisAvailable } from '../config/redis';
import { RegistrationOtp } from '../models/RegistrationOtp';
import { processAuctionLifecycle } from '../services/auctionService';
import { releaseExpiredOrderReservations } from '../services/orderLifecycleService';
import { env } from '../config/env';

let maintenanceQueue: Queue | null = null;
let maintenanceWorker: Worker | null = null;
let fallbackInterval: NodeJS.Timeout | null = null;

export const runScheduledMaintenanceTick = async (): Promise<void> => {
  try {
    await processAuctionLifecycle();
    await releaseExpiredOrderReservations();
    await RegistrationOtp.deleteMany({ expiresAt: { $lte: new Date() } });
  } catch (err) {
    if (!env.isTest) {
      console.error('[Jobs] Maintenance tick error:', err);
    }
  }
};

export const startBackgroundWorkers = async (): Promise<void> => {
  if (env.isTest) return;

  await initRedis();
  const redis = getRedisClient();

  if (redis && isRedisAvailable()) {
    try {
      maintenanceQueue = new Queue('story-art-maintenance', { connection: redis });
      await maintenanceQueue.upsertJobScheduler(
        'story-art-lifecycle-tick',
        { every: 30_000 },
        { name: 'lifecycle-tick', data: {} }
      );

      maintenanceWorker = new Worker(
        'story-art-maintenance',
        async () => {
          await runScheduledMaintenanceTick();
        },
        { connection: redis }
      );

      maintenanceWorker.on('error', (err) => {
        console.warn('[BullMQ] Worker error:', err.message);
      });

      console.log('[Jobs] BullMQ repeatable scheduler active (every 30s)');
      return;
    } catch (err) {
      console.warn('[Jobs] Failed to initialize BullMQ, using fallback interval:', err);
    }
  }

  if (!fallbackInterval) {
    fallbackInterval = setInterval(() => {
      void runScheduledMaintenanceTick();
    }, 30_000);
    // Run once shortly after startup
    setTimeout(() => void runScheduledMaintenanceTick(), 3000);
    console.log('[Jobs] In-process lifecycle scheduler active (Redis fallback mode)');
  }
};

export const stopBackgroundWorkers = async (): Promise<void> => {
  if (fallbackInterval) {
    clearInterval(fallbackInterval);
    fallbackInterval = null;
  }
  if (maintenanceWorker) {
    await maintenanceWorker.close();
    maintenanceWorker = null;
  }
  if (maintenanceQueue) {
    await maintenanceQueue.close();
    maintenanceQueue = null;
  }
};
