import mongoose from 'mongoose';
import { env } from './env';

let isConnected = false;

export const connectDatabase = async (uriOverride?: string): Promise<typeof mongoose> => {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const targetUri = uriOverride || env.mongodbUri;
  mongoose.set('strictQuery', true);

  // Extract explicit db name if present in URI path; otherwise default cleanly to 'story_art'
  let explicitDbName: string | undefined;
  try {
    const cleaned = targetUri.replace(/^mongodb(\+srv)?:\/\/[^/]+\/?/, '');
    const pathPart = cleaned.split('?')[0]?.trim();
    if (pathPart) explicitDbName = pathPart;
  } catch {
    explicitDbName = undefined;
  }

  const conn = await mongoose.connect(targetUri, {
    ...(explicitDbName ? {} : { dbName: 'story_art' }),
    autoIndex: true,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 12000,
  });

  isConnected = true;
  if (!env.isTest) {
    console.log(`[Database] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
  }
  return conn;
};

export const disconnectDatabase = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
};
