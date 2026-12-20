import mongoose from "mongoose";
import { env } from "./env.js";

mongoose.set("strictQuery", true);
mongoose.set("sanitizeFilter", true);
mongoose.set("bufferCommands", false);

let connectionPromise = null;

export async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(env.MONGODB_URI, {
      autoIndex: false,
      autoCreate: false,
      maxPoolSize: 20,
      minPoolSize: 1,
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000,
      maxIdleTimeMS: 30000,
      retryReads: true,
      retryWrites: true
    })
    .then((instance) => instance.connection)
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
}

export async function disconnectDatabase() {
  if (connectionPromise) {
    await connectionPromise.catch(() => undefined);
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function pingDatabase() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("MongoDB is disconnected");
  }

  const response = await mongoose.connection.db.admin().ping();

  return response.ok === 1;
}

export function getDatabaseStatus() {
  const statuses = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting"
  };

  return statuses[mongoose.connection.readyState] ?? "unknown";
}

export default mongoose;
