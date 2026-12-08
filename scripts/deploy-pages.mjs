#!/usr/bin/env node
/**
 * Deploys web/dist to Cloudflare Pages with the token from .env.local (creates the project on the
 * first run). Run through `npm run deploy` in web/, which builds first.
 */
import { execSync } from "node:child_process";
import { join } from "node:path";
import { HUB_ROOT, loadEnv } from "./env.mjs";
import { pagesUrl } from "./pages-url.mjs";

const env = loadEnv(["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_PAGES_PROJECT"]);
const run = (cmd, opts = {}) => execSync(cmd, { stdio: "inherit", env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: env.CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN: env.CLOUDFLARE_API_TOKEN }, ...opts });
const project = env.CLOUDFLARE_PAGES_PROJECT;

try {
    run(`npx --yes wrangler@3 pages project create ${project} --production-branch main`, { stdio: "ignore" });
    console.log(`created Pages project ${project}`);
} catch { /* already exists */ }
run(`npx --yes wrangler@3 pages deploy ${join(HUB_ROOT, "web", "dist")} --project-name ${project} --branch main --commit-dirty=true`);
console.log(`catalog: ${await pagesUrl(env)}`);
