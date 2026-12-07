/** Reads tool-hub/.env.local (KEY=value lines) without printing anything. */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HUB_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

export function loadEnv(required = []) {
    const file = join(HUB_ROOT, ".env.local");
    if (!existsSync(file)) throw new Error(".env.local is missing — copy .env.example and fill it");
    const env = {};
    for (const line of readFileSync(file, "utf8").split("\n")) {
        const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
        if (m) env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
    }
    const missing = required.filter((k) => !env[k]);
    if (missing.length) throw new Error(`.env.local: empty ${missing.join(", ")}`);
    return env;
}
