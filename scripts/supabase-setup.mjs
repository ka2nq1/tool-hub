#!/usr/bin/env node
/**
 * Sets up (or brings up to date) the Supabase project from .env.local, through the Management API —
 * no Supabase CLI needed:
 *
 *   1. applies supabase/migrations/*.sql that were not applied yet (recorded in toolhub_migrations);
 *   2. auth: Google on (client id/secret), email+password off, site URL and redirect allow-list
 *      (catalog on Pages, local dev, `toolhub login`);
 *   3. writes cli/hub.json — the public URL + publishable key the CLI ships with.
 *
 *   node scripts/supabase-setup.mjs [--dry-run]
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { HUB_ROOT, loadEnv } from "./env.mjs";
import { writeFileSync } from "node:fs";
import { pagesUrl } from "./pages-url.mjs";

const dryRun = process.argv.includes("--dry-run");
const env = loadEnv([
    "SUPABASE_PROJECT_REF", "SUPABASE_ACCESS_TOKEN", "VITE_SUPABASE_URL", "VITE_SUPABASE_PUBLISHABLE_KEY",
    "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "CLOUDFLARE_PAGES_PROJECT", "CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN",
]);
const API = `https://api.supabase.com/v1/projects/${env.SUPABASE_PROJECT_REF}`;
const SITE = await pagesUrl(env);
export const CLI_CALLBACK_PORT = 53682;
// GitHub Pages of this repo, filled by .github/workflows/demos.yml.
const DEMOS = "https://ka2nq1.github.io/tool-hub/demos";

async function api(method, path, body) {
    const res = await fetch(`${API}${path}`, {
        method,
        headers: { Authorization: `Bearer ${env.SUPABASE_ACCESS_TOKEN}`, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 500)}`);
    return text ? JSON.parse(text) : null;
}

const sql = (query) => api("POST", "/database/query", { query });

async function migrate() {
    await sql("create table if not exists public.toolhub_migrations (name text primary key, applied_at timestamptz not null default now()); alter table public.toolhub_migrations enable row level security;");
    const applied = new Set((await sql("select name from public.toolhub_migrations")).map((r) => r.name));
    const dir = join(HUB_ROOT, "supabase", "migrations");
    for (const name of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
        if (applied.has(name)) continue;
        console.log(`migration ${name}${dryRun ? " (dry run)" : ""}`);
        if (dryRun) continue;
        const body = readFileSync(join(dir, name), "utf8");
        // One request = one transaction: a failing migration leaves nothing half-applied.
        await sql(`begin;\n${body}\ninsert into public.toolhub_migrations (name) values ('${name}');\ncommit;`);
    }
}

async function configureAuth() {
    const config = {
        site_url: SITE,
        uri_allow_list: [`${SITE}/**`, "http://localhost:5173/**", `http://127.0.0.1:${CLI_CALLBACK_PORT}/**`].join(","),
        external_google_enabled: true,
        external_google_client_id: env.GOOGLE_CLIENT_ID,
        external_google_secret: env.GOOGLE_CLIENT_SECRET,
        external_email_enabled: false,
    };
    console.log(`auth: Google on, email off, site ${SITE}${dryRun ? " (dry run)" : ""}`);
    if (!dryRun) await api("PATCH", "/config/auth", config);
}

function writeCliConfig() {
    const hub = { url: env.VITE_SUPABASE_URL, publishableKey: env.VITE_SUPABASE_PUBLISHABLE_KEY, site: SITE, callbackPort: CLI_CALLBACK_PORT, demos: DEMOS };
    console.log(`cli/hub.json${dryRun ? " (dry run)" : ""}`);
    if (!dryRun) writeFileSync(join(HUB_ROOT, "cli", "hub.json"), `${JSON.stringify(hub, null, 4)}\n`);
}

try {
    await migrate();
    await configureAuth();
    writeCliConfig();
    console.log("done");
} catch (err) {
    console.error(`setup: ${err.message}`);
    process.exit(1);
}
