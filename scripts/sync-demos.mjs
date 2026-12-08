#!/usr/bin/env node
/**
 * Copies every built demo from the private `demos` bucket into <out>/demos/<tool>/<version>/ for
 * GitHub Pages (.github/workflows/demos.yml). Writes demos/index.json; if it matches what Pages
 * already serves, sets the `changed=false` step output and the workflow skips the deploy.
 *
 *   SUPABASE_URL=… SUPABASE_SECRET_KEY=… node scripts/sync-demos.mjs site
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, GITHUB_OUTPUT } = process.env;
if (!url || !key) throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY are required");
const out = process.argv[2] ?? "site";
const PAGES = "https://ka2nq1.github.io/tool-hub";
const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function list(prefix) {
    const files = [];
    for (let offset = 0; ; offset += 1000) {
        const res = await fetch(`${url}/storage/v1/object/list/demos`, {
            method: "POST",
            headers: { ...headers, "Content-Type": "application/json" },
            body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
        });
        if (!res.ok) throw new Error(`list ${prefix}: ${res.status} ${await res.text()}`);
        const page = await res.json();
        for (const e of page) {
            const path = prefix ? `${prefix}/${e.name}` : e.name;
            if (e.id === null) files.push(...(await list(path))); // a folder
            else files.push({ path, updated: e.updated_at });
        }
        if (page.length < 1000) return files;
    }
}

const files = await list("");
const index = JSON.stringify(files.map((f) => `${f.path}@${f.updated}`).sort());
const live = await fetch(`${PAGES}/demos/index.json`).then((r) => (r.ok ? r.text() : "")).catch(() => "");
if (live.trim() === index && !process.argv.includes("--force")) {
    console.log(`no changes (${files.length} files)`);
    if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, "changed=false\n");
    process.exit(0);
}

for (const f of files) {
    const res = await fetch(`${url}/storage/v1/object/authenticated/demos/${f.path.split("/").map(encodeURIComponent).join("/")}`, { headers });
    if (!res.ok) throw new Error(`download ${f.path}: ${res.status}`);
    const target = join(out, "demos", f.path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, Buffer.from(await res.arrayBuffer()));
}
writeFileSync(join(out, "demos", "index.json"), index);
writeFileSync(join(out, ".nojekyll"), "");
writeFileSync(join(out, "index.html"), `<!doctype html><meta http-equiv="refresh" content="0;url=https://toolhub-69n.pages.dev">`);
console.log(`${files.length} files`);
if (GITHUB_OUTPUT) appendFileSync(GITHUB_OUTPUT, "changed=true\n");
