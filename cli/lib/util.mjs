/** Small file and version helpers shared by every command. No dependencies beyond Node. */

import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

export const IGNORED = new Set([".DS_Store", "node_modules", ".git"]);

export const posix = (p) => p.split(sep).join("/");

export function hashOf(file) {
    return existsSync(file) ? createHash("sha1").update(readFileSync(file)).digest("hex") : null;
}

/** Every file under `dir`, as absolute paths. Skips dependencies and VCS folders. */
export function walk(dir) {
    const out = [];
    for (const name of readdirSync(dir)) {
        if (IGNORED.has(name)) continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) out.push(...walk(full));
        else out.push(full);
    }
    return out;
}

export function copyFile(from, to) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
}

export function readJson(file) {
    return JSON.parse(readFileSync(file, "utf8"));
}

export function writeJson(file, value) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(value, null, 4)}\n`);
}

export function commitOf(dir) {
    try {
        return execSync("git rev-parse --short HEAD", { cwd: dir, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
    } catch {
        return null;
    }
}

/** The folder's path inside its git repository ("vfx-lab"), or null outside one. */
export function repoDirOf(dir) {
    try {
        const top = execSync("git rev-parse --show-toplevel", { cwd: dir, stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
        return posix(relative(top, dir));
    } catch {
        return null;
    }
}

export const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

/** Orders versions newest first; a pre-release sorts below its release. */
export function compareVersions(a, b) {
    const pa = SEMVER.exec(a), pb = SEMVER.exec(b);
    if (!pa || !pb) return a.localeCompare(b);
    for (let i = 1; i <= 3; i++) {
        const d = Number(pa[i]) - Number(pb[i]);
        if (d) return d;
    }
    if (pa[4] === pb[4]) return 0;
    if (!pa[4]) return 1;
    if (!pb[4]) return -1;
    return pa[4].localeCompare(pb[4]);
}

/** `vfx-lab@0.3.0=lab,firepit` → { id, version, modules } */
export function parseSpec(spec) {
    const m = /^([a-z0-9][a-z0-9-]*)(?:@([^=]+))?(?:=(.*))?$/.exec(spec);
    if (!m) throw new Error(`bad tool spec "${spec}" — expected id[@version][=module,module]`);
    return { id: m[1], version: m[2] ?? null, modules: m[3] ? m[3].split(",").map((s) => s.trim()).filter(Boolean) : null };
}

export function print(report, dryRun = false) {
    for (const [key, list] of Object.entries(report)) {
        if (!list?.length) continue;
        console.log(`${key}${dryRun ? " (dry run)" : ""}: ${list.length}`);
        for (const item of list) console.log(`  ${item}`);
    }
}
