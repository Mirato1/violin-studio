/**
 * `npm run dev:sandbox`: the app on http://localhost:3001 with its own data, for trying things out.
 *
 * Same code as `npm run dev`, but it reads and writes the sandbox database (`<real>-sandbox` on the
 * same MongoDB server) or `.data-sandbox/` without MongoDB, builds into `.next-sandbox/` so it can
 * run beside the normal dev server, and shows a "Sandbox" badge in the header.
 * Fill it with a copy of the real data with `npm run sandbox:seed -- --write`.
 */
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { SANDBOX_DATA_DIR, SANDBOX_PORT, assertSandbox, mongoUri, realDbName, sandboxDbName } from "./sandbox.mjs";

const uri = mongoUri();
const env = { ...process.env, DATA_DIR: SANDBOX_DATA_DIR, NEXT_DIST_DIR: ".next-sandbox", NEXT_PUBLIC_SANDBOX: "1" };
if (uri) {
  env.MONGODB_DB = sandboxDbName(uri);
  assertSandbox(env.MONGODB_DB, realDbName(uri));
}
console.log(`Sandbox: ${uri ? `database "${env.MONGODB_DB}"` : `files in ${SANDBOX_DATA_DIR}/`} · http://localhost:${SANDBOX_PORT}\n`);

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "-p", String(SANDBOX_PORT), ...process.argv.slice(2)], { env, stdio: "inherit" });
child.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
