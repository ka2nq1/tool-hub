/**
 * The ToolHub server (Supabase) as the CLI sees it: sign-in, REST and storage.
 *
 * `toolhub login` is Google sign-in in the browser with PKCE: the CLI listens on 127.0.0.1, Supabase
 * redirects there with a code, the CLI trades it for a session and keeps it in
 * ~/.toolhub/credentials.json (readable only by you), refreshing it when it expires.
 */

import { createHash, randomBytes } from "node:crypto";
import { exec } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CONFIG = join(dirname(fileURLToPath(import.meta.url)), "..", "hub.json");
const CREDENTIALS = join(homedir(), ".toolhub", "credentials.json");

export function hubConfig() {
    if (!existsSync(CONFIG)) return null;
    return JSON.parse(readFileSync(CONFIG, "utf8"));
}

/** Remote unless TOOLHUB_LOCAL=1, or the hub is not configured yet. */
export function isRemote() {
    return !process.env.TOOLHUB_LOCAL && !!hubConfig();
}

const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

function saveSession(session) {
    mkdirSync(dirname(CREDENTIALS), { recursive: true });
    writeFileSync(CREDENTIALS, JSON.stringify(session, null, 2));
    chmodSync(CREDENTIALS, 0o600);
}

async function authRequest(grant, body) {
    const hub = hubConfig();
    const res = await fetch(`${hub.url}/auth/v1/token?grant_type=${grant}`, {
        method: "POST",
        headers: { apikey: hub.publishableKey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(`sign-in failed: ${data.error_description ?? data.msg ?? res.status}`);
    return {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + data.expires_in,
        email: data.user?.email,
        user_id: data.user?.id,
    };
}

export async function login() {
    const hub = hubConfig();
    if (!hub) throw new Error("the hub is not configured (cli/hub.json) — pull tool-hub");
    const verifier = b64url(randomBytes(32));
    const challenge = b64url(createHash("sha256").update(verifier).digest());
    const redirect = `http://127.0.0.1:${hub.callbackPort}/callback`;
    const url = `${hub.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirect)}`
        + `&code_challenge=${challenge}&code_challenge_method=s256`;

    const code = await new Promise((resolve, reject) => {
        const server = createServer((req, res) => {
            const u = new URL(req.url, redirect);
            if (u.pathname !== "/callback") return res.writeHead(404).end();
            const code = u.searchParams.get("code");
            const error = u.searchParams.get("error_description");
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(`<body style="font:16px system-ui;background:#0B0D12;color:#e6e8ef;display:grid;place-items:center;height:100vh">${code ? "Signed in to ToolHub. You can close this tab." : `Sign-in failed: ${error ?? "no code"}`}</body>`);
            server.close();
            code ? resolve(code) : reject(new Error(error ?? "no code in the callback"));
        });
        server.on("error", reject);
        server.listen(hub.callbackPort, "127.0.0.1", () => {
            console.log(`Opening the browser to sign in with Google…\nIf it does not open: ${url}`);
            exec(`${process.platform === "darwin" ? "open" : process.platform === "win32" ? "start \"\"" : "xdg-open"} "${url}"`);
        });
        setTimeout(() => { server.close(); reject(new Error("timed out waiting for the browser")); }, 180_000).unref();
    });
    const session = await authRequest("pkce", { auth_code: code, code_verifier: verifier });
    saveSession(session);
    return session;
}

export function logout() {
    rmSync(CREDENTIALS, { force: true });
}

/** A valid session, refreshed if needed; throws if not signed in. */
export async function session() {
    if (!existsSync(CREDENTIALS)) throw new Error("not signed in — toolhub login");
    let s = JSON.parse(readFileSync(CREDENTIALS, "utf8"));
    if (s.expires_at - 60 < Date.now() / 1000) {
        s = await authRequest("refresh_token", { refresh_token: s.refresh_token });
        saveSession(s);
    }
    return s;
}

async function headers(extra = {}) {
    const hub = hubConfig();
    const s = await session();
    return { apikey: hub.publishableKey, Authorization: `Bearer ${s.access_token}`, ...extra };
}

/** PostgREST: rest("tools?select=id&id=eq.x"), rest("tools", { method: "POST", body }) */
export async function rest(path, { method = "GET", body, prefer } = {}) {
    const res = await fetch(`${hubConfig().url}/rest/v1/${path}`, {
        method,
        headers: await headers({ "Content-Type": "application/json", ...(prefer ? { Prefer: prefer } : {}) }),
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path.split("?")[0]}: ${res.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
}

export async function rpc(fn, args) {
    return rest(`rpc/${fn}`, { method: "POST", body: args });
}

/** Calls a Supabase Edge Function with the user's session; returns its text. */
export async function invoke(fn, body = {}) {
    const res = await fetch(`${hubConfig().url}/functions/v1/${fn}`, {
        method: "POST",
        headers: await headers({ "Content-Type": "application/json" }),
        body: JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${fn}: ${res.status} ${text.slice(0, 300)}`);
    return text;
}

const objectPath = (path) => path.split("/").map(encodeURIComponent).join("/");

/** Write-once upload; an object that is already there (a retried publish) counts as done. */
export async function upload(bucket, path, data, contentType = "application/octet-stream") {
    const res = await fetch(`${hubConfig().url}/storage/v1/object/${bucket}/${objectPath(path)}`, {
        method: "POST",
        headers: await headers({ "Content-Type": contentType, "x-upsert": "false" }),
        body: data,
    });
    if (res.ok) return;
    const text = await res.text();
    if (res.status === 409 || /already exists|Duplicate/i.test(text)) return;
    throw new Error(`upload ${bucket}/${path}: ${res.status} ${text.slice(0, 200)}`);
}

export async function download(bucket, path) {
    const res = await fetch(`${hubConfig().url}/storage/v1/object/authenticated/${bucket}/${objectPath(path)}`, { headers: await headers() });
    if (!res.ok) throw new Error(`download ${bucket}/${path}: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
}

/** Runs `fn` over `items` with at most `n` at a time. */
export async function pool(items, n, fn) {
    let i = 0;
    await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
        while (i < items.length) await fn(items[i++]);
    }));
}
