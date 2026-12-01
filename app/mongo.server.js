import mongoose from "mongoose";

// Reuse the MongoDb connection during devlopments reloads
const cached = globalThis.mongooseGlobal || { connection: null, promise: null };

if (!globalThis.mongooseGlobal) {
  globalThis.mongooseGlobal = cached;
}

export async function connectMongoDB() {
  // return the existing connection if already connected
  if (cached.connection) {
    return cached.connection;
  }
  // if not create
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("Mongo db uri is missing from enviroment variable");
  }
  //create one connectio promise and reuse it
  // Create one connection promise and reuse it.
  if (!cached.promise) {
    cached.promise = mongoose.connect(mongoUri, {
      bufferCommands: false,
    });
  }
  try {
    cached.connection = await cached.promise;
    return cached.connection;
  } catch (error) {
    cached.promise = null;
    throw error;
  }
}
