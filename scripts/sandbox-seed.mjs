/**
 * `npm run sandbox:seed`: copy the real data into the sandbox (see dev-sandbox.mjs), so it can be tried
 * out with real scores, cards and journal without touching them.
 *
 *   npm run sandbox:seed                          dry run: lists what would be copied and its size
 *   npm run sandbox:seed -- --write               replaces the sandbox with a fresh copy
 *   npm run sandbox:seed -- --write --recordings  also copies the recorded takes (audio can be large)
 *
 * The real database is only read. The copy goes to `<real>-sandbox` on the same server (or `SANDBOX_DB`),
 * and the script refuses any target whose name does not end in "-sandbox". Without MongoDB it copies
 * `.data/` to `.data-sandbox/` instead.
 */
import dns from "node:dns";
import { cp, rm, stat } from "node:fs/promises";
import mongoose from "mongoose";
import { SANDBOX_DATA_DIR, assertSandbox, mongoUri, realDbName, sandboxDbName } from "./sandbox.mjs";

const WRITE = process.argv.includes("--write");
const RECORDINGS = process.argv.includes("--recordings");
/** The takes: their metadata and their audio (GridFS bucket "recordings"). */
const RECORDING_COLLECTIONS = new Set(["recordings", "recordings.files", "recordings.chunks"]);
const BATCH = 500;

const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function connect(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  } catch (error) {
    // Same fallback as the app: some local resolvers refuse the SRV lookup that mongodb+srv:// needs.
    if (error?.syscall !== "querySrv") throw error;
    dns.setServers(["1.1.1.1", "8.8.8.8"]);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  }
}

async function seedFiles() {
  const exists = await stat(".data").then(() => true, () => false);
  if (!exists) return console.log("No .data/ folder: nothing to copy.");
  console.log(`Files: .data/ → ${SANDBOX_DATA_DIR}/. ${WRITE ? "Writing." : "Dry run: add --write to copy."}`);
  if (!WRITE) return;
  await rm(SANDBOX_DATA_DIR, { recursive: true, force: true });
  await cp(".data", SANDBOX_DATA_DIR, {
    recursive: true,
    filter: (src) => RECORDINGS || !/[\\/]recordings([\\/]|$)/.test(src),
  });
  console.log("Done.");
}

async function seedMongo(uri) {
  const realName = realDbName(uri);
  const targetName = sandboxDbName(uri);
  assertSandbox(targetName, realName);

  await connect(uri);
  const client = mongoose.connection.getClient();
  const real = client.db(realName);
  const target = client.db(targetName);
  console.log(`From "${realName}" (read only) to "${targetName}". ${WRITE ? "Writing." : "Dry run: add --write to copy."}\n`);

  const collections = (await real.listCollections({ type: "collection" }).toArray()).map((c) => c.name).filter((n) => !n.startsWith("system."));
  for (const name of collections.sort()) {
    const skipped = !RECORDINGS && RECORDING_COLLECTIONS.has(name);
    const stats = await real.command({ collStats: name }).catch(() => ({ count: 0, size: 0 }));
    console.log(`${skipped ? "skip " : "copy "} ${name.padEnd(24)} ${String(stats.count).padStart(6)} docs  ${mb(stats.size).padStart(9)}${skipped ? "  (add --recordings)" : ""}`);
    if (!WRITE) continue;

    // The sandbox copy is replaced, never merged: drop it first.
    await target.collection(name).drop().catch(() => {});
    if (skipped) continue;
    let batch = [];
    for await (const doc of real.collection(name).find({})) {
      batch.push(doc);
      if (batch.length === BATCH) {
        await target.collection(name).insertMany(batch, { ordered: false });
        batch = [];
      }
    }
    if (batch.length) await target.collection(name).insertMany(batch, { ordered: false });
    for (const index of await real.collection(name).indexes()) {
      if (index.name === "_id_") continue;
      const options = { ...index };
      for (const field of ["key", "v", "ns"]) delete options[field];
      await target.collection(name).createIndex(index.key, options).catch(() => {});
    }
  }
  console.log(WRITE ? "\nDone." : "");
  await mongoose.disconnect();
}

const uri = mongoUri();
if (uri && /[<>]/.test(uri)) throw new Error("MONGODB_URI still contains a <placeholder>: put the real password in .env.local");
await (uri ? seedMongo(uri) : seedFiles());
