/**
 * Where packages come from.
 *
 * Remote (the hub is configured in cli/hub.json and you are signed in): versions and manifests from
 * the server, files downloaded once into ~/.toolhub/cache/<id>/<version>/ — the same layout `pack`
 * writes, so everything after `loadPackage` reads plain files.
 * Local (TOOLHUB_LOCAL=1): ~/.toolhub/registry, filled by `toolhub pack`; for trying a tool before
 * publishing it.
 */

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { download, isRemote, pool, rest } from "./hub.mjs";
import { compareVersions, readJson } from "./util.mjs";

const HOME = join(homedir(), ".toolhub");
export const FROM_HUB = ".from-hub"; // marks a cache entry that matches the published version

export const localRoot = () => process.env.TOOLHUB_REGISTRY || join(HOME, "registry");
export const cacheRoot = () => join(HOME, "cache");
export const registryRoot = () => (isRemote() ? cacheRoot() : localRoot());

function localVersions(id) {
    const dir = join(localRoot(), id);
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((v) => existsSync(join(dir, v, "toolhub.json"))).sort((a, b) => compareVersions(b, a));
}

export async function versionsOf(id) {
    if (!isRemote()) return localVersions(id);
    const rows = await rest(`tool_versions?tool_id=eq.${encodeURIComponent(id)}&select=version`);
    return rows.map((r) => r.version).sort((a, b) => compareVersions(b, a));
}

/** Every path a package holds, relative to its folder. */
export function packagePaths(manifest) {
    const paths = [];
    for (const mod of Object.values(manifest.modules)) {
        paths.push(...mod.files.map((p) => `files/${p}`), ...mod.scaffold.map((p) => `scaffold/${p}`));
    }
    const docs = manifest.docs ?? {};
    for (const name of [docs.readme, docs.integration, docs.changelog, ...(docs.extra ?? [])]) if (name) paths.push(`docs/${name}`);
    return paths;
}

async function fetchPackage(id, version, dir) {
    const [row] = await rest(`tool_versions?tool_id=eq.${encodeURIComponent(id)}&version=eq.${encodeURIComponent(version)}&select=manifest`);
    if (!row) throw new Error(`${id}@${version} is not published`);
    rmSync(dir, { recursive: true, force: true });
    const paths = packagePaths(row.manifest);
    process.stdout.write(`downloading ${id}@${version} (${paths.length} files)… `);
    await pool(paths, 8, async (p) => {
        const data = await download("packages", `${id}/${version}/${p}`);
        mkdirSync(dirname(join(dir, p)), { recursive: true });
        writeFileSync(join(dir, p), data);
    });
    writeFileSync(join(dir, "toolhub.json"), `${JSON.stringify(row.manifest, null, 4)}\n`);
    writeFileSync(join(dir, FROM_HUB), new Date().toISOString());
    console.log("done");
}

/** A version's files on disk: { dir, manifest }. Latest when `version` is null. */
export async function loadPackage(id, version = null) {
    const versions = await versionsOf(id);
    if (!versions.length) throw new Error(`"${id}" is not ${isRemote() ? "published" : `in the local registry (${localRoot()})`} — toolhub search`);
    const v = version ?? versions[0];
    if (!versions.includes(v)) throw new Error(`${id}@${v} does not exist; have ${versions.join(", ")}`);
    const dir = join(registryRoot(), id, v);
    if (isRemote() && !existsSync(join(dir, FROM_HUB))) await fetchPackage(id, v, dir);
    return { dir, manifest: readJson(join(dir, "toolhub.json")) };
}

/** Catalog rows: { id, name, version, kind, summary, tags, modules[] (local only), versions } */
export async function listPackages() {
    if (isRemote()) {
        const rows = await rest("tools?select=id,name,summary,kind,tags,latest_version,status,verified&order=id");
        return rows.map((t) => ({ ...t, version: t.latest_version ?? "—", modules: [], versions: null }));
    }
    const root = localRoot();
    if (!existsSync(root)) return [];
    return readdirSync(root).filter((id) => localVersions(id).length).map((id) => {
        const versions = localVersions(id);
        const m = readJson(join(root, id, versions[0], "toolhub.json"));
        return { ...m, modules: Object.entries(m.modules).filter(([n]) => n).map(([n, mod]) => `${n} ${mod.summary}`), versions: versions.length };
    });
}

/** Module names a selection like `lab,firepit,*` stands for. */
export function expandModuleNames(manifest, names) {
    const all = Object.keys(manifest.modules).filter(Boolean);
    const out = [];
    for (const name of names) {
        if (name === "*") {
            out.push(...all.filter((n) => manifest.modules[n].default));
            continue;
        }
        if (all.includes(name)) out.push(name);
        else if (manifest.shortFamily && all.includes(`${manifest.shortFamily}/${name}`)) out.push(`${manifest.shortFamily}/${name}`);
        else {
            const near = all.filter((n) => n.includes(name)).slice(0, 8);
            throw new Error(`${manifest.id} has no module "${name}"${near.length ? ` — did you mean ${near.join(", ")}?` : ` — toolhub info ${manifest.id}`}`);
        }
    }
    return out;
}

