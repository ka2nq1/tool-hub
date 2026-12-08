/**
 * `toolhub publish` — pack the tool and put the version on the server:
 *
 *   1. checks: signed in, the version is new, you may publish this tool (owner, maintainer, admin);
 *   2. a new id becomes a new tool owned by you;
 *   3. uploads the package (write-once) and the previews, then records the version — last, so a
 *      version never appears without its files; a failed publish can simply be run again;
 *   4. refreshes the catalog card (name, summary, tags, latest version).
 */

import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { hubConfig, invoke, isRemote, pool, rest, rpc, session, upload } from "./hub.mjs";
import { pack } from "./pack.mjs";
import { cacheRoot, FROM_HUB, packagePaths, versionsOf } from "./registry.mjs";
import { compareVersions, posix, readJson, walk } from "./util.mjs";
import { loadSource } from "./manifest.mjs";

const TYPES = { ".json": "application/json", ".md": "text/markdown", ".ts": "text/plain", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".html": "text/html", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".webm": "video/webm", ".mp4": "video/mp4", ".glb": "model/gltf-binary" };
const typeOf = (p) => TYPES[extname(p).toLowerCase()] ?? "application/octet-stream";

/** What the catalog card needs per language; module texts and the README stay in the version's manifest. */
const cardI18n = (m) => Object.fromEntries(Object.entries(m.i18n ?? {}).map(([lang, tr]) => [lang, { name: tr.name, summary: tr.summary, description: tr.description }]));

export async function publish(dir, { demo = true } = {}) {
    if (!isRemote()) throw new Error("publish needs the hub (cli/hub.json) and no TOOLHUB_LOCAL");
    const me = await session();
    const { manifest: src } = loadSource(dir);
    const { id, version } = src;

    const [tool] = await rest(`tools?id=eq.${encodeURIComponent(id ?? "")}&select=id,latest_version`);
    if (tool && !(await rpc("can_publish", { tool: id }))) {
        throw new Error(`you cannot publish ${id}: ask its owner to add you as a maintainer (tool page → Maintainers)`);
    }
    if ((await versionsOf(id)).includes(version)) throw new Error(`${id}@${version} is already published — bump "version"`);

    const dest = pack(dir, { force: true, into: cacheRoot(), demo: demo && !!src.demo });
    const m = readJson(join(dest, "toolhub.json"));
    if (!tool) {
        await rest("tools", { method: "POST", body: { id, name: m.name, summary: m.summary, kind: m.kind, tags: m.tags ?? [] }, prefer: "return=minimal" });
        console.log(`new tool ${id}, owned by ${me.email}`);
    }

    const paths = packagePaths(m);
    let done = 0;
    await pool(paths, 6, async (p) => {
        await upload("packages", `${id}/${version}/${p}`, readFileSync(join(dest, p)), typeOf(p));
        if (++done % 25 === 0) process.stdout.write(`\ruploaded ${done}/${paths.length}`);
    });
    console.log(`\ruploaded ${paths.length}/${paths.length} files`);
    for (const name of m.preview ?? []) {
        await upload("previews", `${id}/${version}/${name}`, readFileSync(join(dest, "preview", name)), typeOf(name));
    }

    // The built demo goes to the private `demos` bucket; the demos workflow copies it to GitHub Pages
    // (started right after the version is recorded, below).
    let demoUrl = null;
    const demoDir = join(dest, "demo");
    if (existsSync(demoDir)) {
        const files = walk(demoDir).map((f) => posix(relative(demoDir, f)));
        await pool(files, 6, (p) => upload("demos", `${id}/${version}/${p}`, readFileSync(join(demoDir, p)), typeOf(p)));
        demoUrl = `${hubConfig().demos}/${id}/${version}/index.html`;
        console.log(`demo: ${files.length} files → ${demoUrl}`);
    }

    // Size a playable pays: shipped files (src/) of the always-installed part and the default modules.
    const shipped = Object.entries(m.modules)
        .filter(([name, mod]) => name === "" || mod.default)
        .flatMap(([, mod]) => mod.files)
        .filter((p) => p.startsWith("src/"));
    const sizeKb = Math.round(shipped.reduce((n, p) => n + statSync(join(dest, "files", p)).size, 0) / 1024);
    const doc = (name) => (name ? readFileSync(join(dest, "docs", name), "utf8") : null);
    await rest("tool_versions", {
        method: "POST",
        prefer: "return=minimal",
        body: {
            tool_id: id,
            version,
            manifest: m,
            readme: doc(m.docs.readme),
            integration: doc(m.docs.integration),
            changelog: doc(m.docs.changelog),
            file_count: paths.length,
            size_kb: sizeKb,
            preview: m.preview ?? [],
            demo_url: demoUrl,
            published_by: me.user_id,
        },
    });
    const newest = !tool?.latest_version || compareVersions(version, tool.latest_version) > 0;
    await rest(`tools?id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: {
            name: m.name, summary: m.summary, kind: m.kind, tags: m.tags ?? [], updated_at: new Date().toISOString(),
            // The catalog shows the newest version's texts; an older version published later does not overwrite them.
            ...(newest ? { latest_version: version, description: m.description ?? null, i18n: cardI18n(m) } : {}),
        },
    });
    if (demoUrl) {
        try {
            await invoke("deploy-demos");
            console.log("demo: deploy to GitHub Pages started (live in ~2 minutes)");
        } catch (e) {
            console.warn(`demo: could not start the deploy (${e.message}) — it goes live with the next scheduled run, or run Actions → Demos by hand`);
        }
    }
    writeFileSync(join(dest, FROM_HUB), new Date().toISOString());
    console.log(`published ${id}@${version} (${sizeKb} KB shipped by default)`);
}
