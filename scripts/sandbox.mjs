/**
 * Shared by the sandbox scripts: where the real data lives and where the sandbox copy goes.
 * The sandbox is a second database on the same MongoDB server (or `.data-sandbox/` without MongoDB).
 */
import { readFileSync } from "node:fs";

export const SANDBOX_DATA_DIR = ".data-sandbox";
export const SANDBOX_PORT = 3001;

/** MONGODB_URI from the environment or `.env.local`, or null when the app runs on local files. */
export function mongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  try {
    const match = readFileSync(".env.local", "utf8").match(/^MONGODB_URI=(.*)$/m);
    return match?.[1].trim().replace(/^["']|["']$/g, "") || null;
  } catch {
    return null;
  }
}

/** The database the app normally uses: the path of the URI, or MongoDB's default `test`. */
export function realDbName(uri) {
  const name = decodeURIComponent(new URL(uri).pathname.replace(/^\//, ""));
  return name || "test";
}

/** The sandbox database: `SANDBOX_DB`, else the real one's name plus `-sandbox`. */
export function sandboxDbName(uri) {
  return process.env.SANDBOX_DB || `${realDbName(uri)}-sandbox`;
}

/** Never write anywhere but a sandbox. */
export function assertSandbox(name, real) {
  if (!name.endsWith("-sandbox") || name === real) {
    throw new Error(`Refusing to write to "${name}": the sandbox database's name must end in "-sandbox" and differ from the real one.`);
  }
}
