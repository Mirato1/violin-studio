import dns from "node:dns";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

const cached: MongooseCache = (global as Record<string, unknown>).__mongoose as MongooseCache || {
  conn: null,
  promise: null,
};
(global as Record<string, unknown>).__mongoose = cached;

/** Public resolvers used only when the machine's own DNS refuses SRV lookups. */
const FALLBACK_DNS = ["1.1.1.1", "8.8.8.8"];

/**
 * `mongodb+srv://` addresses are found through a DNS SRV query. Some local resolvers
 * (a 127.0.0.1 proxy from a VPN or an ad blocker, for instance) refuse those queries
 * from Node even though the rest of the system resolves fine.
 */
const srvLookupRefused = (error: unknown) => {
  const e = error as { code?: string; syscall?: string } | null;
  return e?.syscall === "querySrv" && (e.code === "ECONNREFUSED" || e.code === "ETIMEOUT" || e.code === "ESERVFAIL");
};

/**
 * `MONGODB_DB` picks another database on the same server, overriding the one in the URI:
 * the sandbox (`npm run dev:sandbox`) uses it so trying things out never writes to the real data.
 */
const options = process.env.MONGODB_DB ? { dbName: process.env.MONGODB_DB } : undefined;

async function connect(): Promise<typeof mongoose> {
  try {
    return await mongoose.connect(MONGODB_URI, options);
  } catch (error) {
    if (!srvLookupRefused(error)) throw error;
    dns.setServers(FALLBACK_DNS);
    return mongoose.connect(MONGODB_URI, options);
  }
}

export default async function dbConnect(): Promise<typeof mongoose> {
  if (cached.conn) return cached.conn;

  if (!MONGODB_URI) {
    throw new Error("Please define the MONGODB_URI environment variable in .env.local");
  }

  cached.promise ??= connect();
  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Don't keep a failed attempt: the next request should try again (the network may be back).
    cached.promise = null;
    throw error;
  }
  return cached.conn;
}
