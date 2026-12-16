import IORedis from 'ioredis';
import { env } from './env';

let redisClient: IORedis | null = null;
let redisAvailable = false;

export const initRedis = async (): Promise<IORedis | null> => {
  if (!env.redisUrl || env.isTest) {
    redisAvailable = false;
    return null;
  }

  if (redisClient && redisAvailable) {
    return redisClient;
  }

  try {
    const client = new IORedis(env.redisUrl, {
      maxRetriesPerRequest: null,
      connectTimeout: 2500,
      lazyConnect: true,
      retryStrategy: (times) => (times > 2 ? null : Math.min(times * 250, 1000)),
    });

    client.on('error', (err) => {
      if (redisAvailable) {
        console.warn('[Redis] Connection error, falling back to in-process worker:', err.message);
      }
      redisAvailable = false;
    });

    await client.connect();
    await client.ping();
    redisClient = client;
    redisAvailable = true;
    console.log('[Redis] Connected successfully for BullMQ queues');
    return redisClient;
  } catch {
    redisAvailable = false;
    console.info('[Redis] Unavailable in current environment; using in-process queue fallback');
    return null;
  }
};

export const getRedisClient = (): IORedis | null => (redisAvailable ? redisClient : null);
export const isRedisAvailable = (): boolean => redisAvailable;

export const closeRedis = async (): Promise<void> => {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
    redisAvailable = false;
  }
};
