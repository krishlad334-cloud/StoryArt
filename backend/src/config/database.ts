import mongoose from 'mongoose';
import { env } from './env';

let listenersBound = false;

const extractExplicitDbName = (uri: string): string | undefined => {
  try {
    const cleaned = uri.replace(/^mongodb(\+srv)?:\/\/[^/]+\/?/, '');
    const pathPart = cleaned.split('?')[0]?.trim();
    return pathPart || undefined;
  } catch {
    return undefined;
  }
};

const bindConnectionListeners = () => {
  if (listenersBound) return;
  listenersBound = true;

  mongoose.connection.on('error', (err) => {
    if (!env.isTest) {
      console.error('[Database] MongoDB runtime error:', err.message);
    }
  });

  mongoose.connection.on('disconnected', () => {
    if (!env.isTest) {
      console.warn('[Database] MongoDB disconnected. Waiting for Mongoose auto-reconnect...');
    }
  });

  mongoose.connection.on('reconnected', () => {
    if (!env.isTest) {
      console.info('[Database] MongoDB reconnected cleanly');
    }
  });
};

export const connectDatabase = async (uriOverride?: string): Promise<typeof mongoose> => {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const targetUri = uriOverride || env.mongodbUri;
  const explicitDbName = extractExplicitDbName(targetUri);
  mongoose.set('strictQuery', true);
  bindConnectionListeners();

  const maxAttempts = env.isTest ? 1 : 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const conn = await mongoose.connect(targetUri, {
        ...(explicitDbName ? {} : { dbName: 'story_art' }),
        autoIndex: true,
        minPoolSize: env.isTest ? 1 : 2,
        maxPoolSize: 10,
        maxIdleTimeMS: 120_000,
        serverSelectionTimeoutMS: 12000,
        socketTimeoutMS: 45000,
      });

      if (!env.isTest) {
        console.log(
          `[Database] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`
        );
      }
      return conn;
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        const delayMs = attempt * 2000;
        console.warn(
          `[Database] Connection attempt ${attempt}/${maxAttempts} failed; retrying in ${delayMs}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError;
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};
