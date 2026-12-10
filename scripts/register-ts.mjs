// Usage: node --import ./scripts/register-ts.mjs scripts/<script>.mts
import { register } from "node:module";
register("./ts-hooks.mjs", import.meta.url);
