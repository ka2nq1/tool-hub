/**
 * `toolhub pack` — turns a tool's source folder into an immutable package in the registry:
 *
 *   <registry>/<id>/<version>/
 *     toolhub.json   the resolved manifest: per module, the playable paths it installs
 *     files/         every installed file, laid out exactly as in a playable
 *     scaffold/      files copied once and then owned by the playable
 *     docs/          README.md, INTEGRATION.md, CHANGELOG.md and extras
 *     preview/       cover + loop for the catalog card
 *     demo/          the built demo (with --demo)
 *
 * A packed version never changes: a fix is a new version. `--force` overwrites, for local testing.
 */

import { execSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { BASE, expand, loadSource } from "./manifest.mjs";
import { localRoot as registryRoot } from "./registry.mjs";
import { commitOf, copyFile, posix, repoDirOf, writeJson } from "./util.mjs";

const META = ["id", "name", "version", "summary", "description", "i18n", "settings", "kind", "tags", "compat", "requires", "suggests", "next", "shortFamily", "push"];

export function check(dir) {
    const source = loadSource(dir);
    return { source, ...expand(source) };
}

/** Runs the demo's build and returns the folder with its index.html. */
export function buildDemo(root, m) {
    const cwd = resolve(root, m.demo.dir);
    console.log(`building the demo: ${m.demo.build} (in ${cwd})`);
    execSync(m.demo.build, { cwd, stdio: "inherit", env: { ...process.env, ...(m.demo.env ?? {}) } });
    const out = resolve(cwd, m.demo.out);
    if (!existsSync(join(out, "index.html"))) throw new Error(`the demo build left no ${m.demo.out}/index.html`);
    return out;
}

export function pack(dir, { demo = false, force = false, into = registryRoot() } = {}) {
    const { source, errors, warnings, files, scaffold } = check(dir);
    const { root, manifest: m } = source;
    for (const w of warnings) console.log(`warning: ${w}`);
    if (errors.length) throw new Error(`the manifest has errors:\n  ${errors.join("\n  ")}`);

    const dest = join(into, m.id, m.version);
    if (existsSync(dest)) {
        if (!force) throw new Error(`${m.id}@${m.version} is already packed — bump "version" (a packed version never changes), or --force while testing`);
        rmSync(dest, { recursive: true });
    }

    const modules = { [BASE]: { files: [], scaffold: [] } };
    for (const [name, mod] of Object.entries(m.modules)) {
        modules[name] = {
            summary: mod.summary ?? "",
            group: mod.group ?? "",
            default: !!mod.default,
            requires: mod.requires ?? [],
            auto: mod.auto ?? [],
            files: [],
            scaffold: [],
        };
    }
    const origin = {};
    for (const f of files) {
        copyFile(f.src, join(dest, "files", f.to));
        modules[f.module].files.push(f.to);
        origin[f.to] = posix(relative(root, f.src));
    }
    for (const f of scaffold) {
        copyFile(f.src, join(dest, "scaffold", f.to));
        modules[f.module].scaffold.push(f.to);
    }

    const docs = {};
    for (const key of ["readme", "integration", "changelog"]) {
        const src = resolve(root, m.docs[key]);
        if (!existsSync(src)) continue;
        docs[key] = `${key === "readme" ? "README" : key === "integration" ? "INTEGRATION" : "CHANGELOG"}.md`;
        copyFile(src, join(dest, "docs", docs[key]));
    }
    docs.extra = m.docs.extra.map((extra) => {
        copyFile(resolve(root, extra), join(dest, "docs", basename(extra)));
        return basename(extra);
    });

    const previewDir = resolve(root, m.preview);
    const previews = existsSync(previewDir) ? readdirSync(previewDir).filter((n) => /^(cover|loop)\.(webp|png|jpg|webm|mp4)$/.test(n)) : [];
    for (const name of previews) copyFile(join(previewDir, name), join(dest, "preview", name));

    let demoState = m.demo ? "not built (pack --demo)" : "none";
    if (m.demo && demo) {
        cpSync(buildDemo(root, m), join(dest, "demo"), { recursive: true });
        demoState = "built";
    }

    const meta = Object.fromEntries(META.filter((k) => m[k] !== undefined).map((k) => [k, m[k]]));
    writeJson(join(dest, "toolhub.json"), {
        ...meta,
        modules,
        docs,
        demo: demoState,
        preview: previews,
        source: { path: root, commit: commitOf(root), repoDir: repoDirOf(root) },
        origin,
        packedAt: new Date().toISOString(),
    });
    const count = Object.values(modules).reduce((n, mod) => n + mod.files.length, 0);
    console.log(`packed ${m.id}@${m.version}: ${count} files, ${Object.keys(m.modules).length} modules, demo ${demoState} → ${dest}`);
    return dest;
}
