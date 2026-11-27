/**
 * StayFinder Database Configuration
 * Manages Mongoose connection to MongoDB Atlas, local MongoDB, or dev in-memory fallback
 */

import mongoose from 'mongoose';
import { config } from './env.js';

let isConnected = false;
let connectionError = null;
let memoryServer = null;

export const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    isConnected = true;
    return mongoose.connection;
  }

  const explicitMongoUri = process.env.MONGODB_URI;

  const sanitizeDbUri = (str) => {
    if (!str || typeof str !== 'string') return '';
    return str.replace(/(mongodb(?:\+srv)?:\/\/[^:]+:)([^@]+)(@)/gi, '$1****$3');
  };

  const attachListeners = () => {
    mongoose.connection.removeAllListeners('error');
    mongoose.connection.removeAllListeners('disconnected');

    mongoose.connection.on('error', (err) => {
      isConnected = false;
      const safeErr = sanitizeDbUri(err.message || 'MongoDB connection error');
      connectionError = safeErr;
      console.warn('[StayFinder DB] MongoDB connection error:', safeErr);
    });

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      console.warn('[StayFinder DB] MongoDB disconnected');
    });
  };

  // 1. If an explicit MONGODB_URI was configured (e.g. MongoDB Atlas), connect to it
  if (explicitMongoUri) {
    try {
      const sanitizedUri = sanitizeDbUri(explicitMongoUri);
      console.log(`[StayFinder DB] Connecting to configured MongoDB (${sanitizedUri})...`);
      const conn = await mongoose.connect(explicitMongoUri, {
        serverSelectionTimeoutMS: 3000,
      });
      isConnected = true;
      connectionError = null;
      console.log('[StayFinder DB] MongoDB connection established successfully');
      attachListeners();
      return conn;
    } catch (err) {
      const safeMsg = sanitizeDbUri(err.message || 'Connection failed');
      console.warn(
        `[StayFinder DB] Connection to configured MongoDB was unsuccessful (${safeMsg}).`
      );

      if (config.env !== 'development' && config.env !== 'test') {
        isConnected = false;
        connectionError = safeMsg;
        throw new Error(safeMsg);
      }
      await mongoose.disconnect().catch(() => {});
      console.log('[StayFinder DB] Falling back to development in-memory MongoDB engine...');
    }
  }

  // 2. In development or test, start the fast in-memory MongoDB engine
  if (config.env === 'development' || config.env === 'test') {
    try {
      console.log('[StayFinder DB] Bootstrapping development in-memory MongoDB engine...');
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      if (!memoryServer) {
        memoryServer = await MongoMemoryServer.create();
      }
      const memUri = memoryServer.getUri();
      console.log(`[StayFinder DB] In-memory MongoDB running at ${memUri}`);

      const conn = await mongoose.connect(memUri);
      isConnected = true;
      connectionError = null;
      console.log('[StayFinder DB] In-memory MongoDB connected successfully');
      attachListeners();
      return conn;
    } catch (memErr) {
      console.error('[StayFinder DB] Could not start in-memory MongoDB:', memErr.message);
      isConnected = false;
      connectionError = memErr.message;
      return null;
    }
  }

  isConnected = false;
  connectionError = 'No MongoDB URI configured';
  return null;
};

export const getDbStatus = () => {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const stateCode = mongoose.connection.readyState;
  return {
    state: states[stateCode] || 'unknown',
    readyState: stateCode,
    isConnected: stateCode === 1,
    isInMemory: Boolean(memoryServer),
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
    error: connectionError,
  };
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};
