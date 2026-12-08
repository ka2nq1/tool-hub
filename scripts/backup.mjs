#!/usr/bin/env node
/**
 * Exports every ToolHub table to one JSON file, through the REST API with the secret key
 * (bypasses RLS). Run daily by .github/workflows/backup.yml, which also keeps the free Supabase
 * project from pausing after a week without requests. Package files in storage are not included:
 * they are rebuilt from the tools' sources with `toolhub publish`.
 *
 *   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/backup.mjs backup.json
 *
 * Restore: insert the rows table by table in the order of TABLES.
 */
import { writeFileSync } from "node:fs";

const TABLES = [
    "profiles", "tools", "tool_maintainers", "tool_versions", "likes", "reviews", "installs", "packs",
    "requests", "request_votes", "request_comments", "platform_feedback", "vfx_presets", "toolhub_migrations",
];
const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = process.env;
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required");
const out = process.argv[2] ?? "backup.json";

const dump = { createdAt: new Date().toISOString(), tables: {} };
for (const table of TABLES) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
        const res = await fetch(`${url}/rest/v1/${table}?select=*`, { headers: { apikey: key, Range: `${from}-${from + 999}`, "Range-Unit": "items" } });
        if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
        const page = await res.json();
        rows.push(...page);
        if (page.length < 1000) break;
    }
    dump.tables[table] = rows;
    console.log(`${table}: ${rows.length}`);
}
writeFileSync(out, JSON.stringify(dump));
