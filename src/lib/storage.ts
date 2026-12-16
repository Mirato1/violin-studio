import path from "node:path";

/**
 * Where the file-backed stores keep their data when MongoDB is not configured: `.data/` normally,
 * or the folder in `DATA_DIR` (the sandbox uses `.data-sandbox/`, so trying things out never touches real data).
 */
export const dataDir = (...parts: string[]) =>
  path.join(process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(process.cwd(), ".data"), ...parts);
