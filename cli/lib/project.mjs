/**
 * Everything that touches a project (a playable): add, update, status, push, resolve, diverge,
 * remove.
 *
 * Nothing is installed as a package: files are copied, and `.toolhub.json` remembers, for every
 * copied file, its tool and the hash it had when copied (the *base*). Every file is then a
 * three-way question — base, the project's copy (local), the registry's version (upstream):
 *
 *   clean      local = base = upstream
 *   local      only the project changed it        → `push` takes it back to the tool's source
 *   upstream   only the tool changed it           → `update` applies it
 *   conflict   both changed it, differently       → merge by hand, then `resolve`
 *   divergent  a deliberate local difference; never updated, never pushed
 *
 * Never overwrites a file it does not track or a local change. Deletes only on `remove`, and only
 * files nobody changed.
 */

import { existsSync, rmSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { BASE } from "./manifest.mjs";
import { isRemote, rest } from "./hub.mjs";
import { expandModuleNames, loadPackage } from "./registry.mjs";
import { copyFile, hashOf, parseSpec, print, readJson, writeJson } from "./util.mjs";

const LOCK = ".toolhub.json";

export function openProject(dir, dryRun) {
    if (!existsSync(join(dir, "package.json"))) throw new Error(`${dir} is not a project (no package.json) — run inside a playable or pass --project`);
    const file = join(dir, LOCK);
    const lock = existsSync(file) ? readJson(file) : { toolhub: 1, tools: {}, files: {} };
    return {
        dir,
        lock,
        dryRun,
        save() {
            if (dryRun) return;
            const files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
            writeJson(file, { ...lock, files });
        },
        copy(from, to) {
            if (!dryRun) copyFile(from, join(dir, to));
        },
    };
}

const upstreamFile = (pkg, path) => join(pkg.dir, "files", path);

function stateOf(project, path, entry, pkg) {
    if (entry.divergent) return "divergent";
    const local = hashOf(join(project.dir, path));
    const upstream = hashOf(upstreamFile(pkg, path));
    if (local === null) return "missing";
    if (upstream === null) return "gone-upstream";
    if (local === upstream) return local === entry.hash ? "clean" : "in-sync";
    if (local === entry.hash) return "upstream";
    if (upstream === entry.hash) return "local";
    return "conflict";
}

/** Copies one file of a package into the project, refusing to clobber anything. */
function track(project, pkg, path, report) {
    const { lock } = project;
    const src = upstreamFile(pkg, path);
    const dest = join(project.dir, path);
    const existing = lock.files[path];
    if (existing && existing.tool !== pkg.manifest.id) {
        report.skipped.push(`${path} (belongs to ${existing.tool})`);
        return;
    }
    const srcHash = hashOf(src);
    const destHash = hashOf(dest);
    if (destHash !== null && destHash !== srcHash && !(existing && destHash === existing.hash)) {
        report.skipped.push(`${path} (exists with different content — not overwritten)`);
        if (!existing) lock.files[path] = { tool: pkg.manifest.id, hash: destHash, note: "pre-existing, differs from the tool" };
        return;
    }
    if (destHash !== srcHash) {
        project.copy(src, path);
        report.copied.push(path);
    }
    lock.files[path] = { ...(existing ?? {}), tool: pkg.manifest.id, hash: srcHash };
}

/**
 * What a set of specs installs, with every dependency: { id → { pkg, modules: Set } }.
 * `moving` names tools allowed to change version (update); anything else installed stays put.
 */
async function plan(project, specs, moving = new Set()) {
    const out = new Map();
    const queue = specs.map((s) => (typeof s === "string" ? parseSpec(s) : s));
    const addModules = (entry, names) => {
        const stack = [...names];
        while (stack.length) {
            const name = stack.pop();
            if (entry.modules.has(name)) continue;
            entry.modules.add(name);
            for (const r of entry.pkg.manifest.modules[name].requires) {
                if (r.startsWith("tool:")) queue.push(parseSpec(r.slice(5)));
                else stack.push(r);
            }
        }
    };
    let changed = true;
    while (changed) {
        while (queue.length) {
            const spec = queue.shift();
            const installed = project.lock.tools[spec.id];
            let entry = out.get(spec.id);
            if (!entry) {
                const version = spec.version ?? (installed && !moving.has(spec.id) ? installed.version : null);
                if (installed && version && version !== installed.version && !moving.has(spec.id)) {
                    throw new Error(`${spec.id}@${installed.version} is installed — toolhub update ${spec.id} first`);
                }
                const pkg = await loadPackage(spec.id, version);
                entry = { pkg, modules: new Set(), fresh: !installed };
                out.set(spec.id, entry);
                for (const r of pkg.manifest.requires ?? []) queue.push(parseSpec(r));
                const keep = (installed?.modules ?? []).filter((n) => pkg.manifest.modules[n]);
                addModules(entry, keep);
                if (!installed && !spec.modules) addModules(entry, expandModuleNames(pkg.manifest, ["*"]));
            } else if (spec.version && spec.version !== entry.pkg.manifest.version) {
                throw new Error(`${spec.id} is wanted at both ${entry.pkg.manifest.version} and ${spec.version}`);
            }
            if (spec.modules) addModules(entry, expandModuleNames(entry.pkg.manifest, spec.modules));
        }
        // A module with `auto` comes along once everything it lists is there (a lab entry for
        // every effect when the lab is installed, whichever was added first).
        changed = false;
        for (const entry of out.values()) {
            for (const [name, mod] of Object.entries(entry.pkg.manifest.modules)) {
                if (name === BASE || entry.modules.has(name) || !mod.auto.length) continue;
                if (mod.auto.every((a) => entry.modules.has(a))) {
                    addModules(entry, [name]);
                    changed = true;
                }
            }
        }
    }
    return out;
}

function filesOf(entry) {
    const mods = entry.pkg.manifest.modules;
    return [BASE, ...entry.modules].flatMap((n) => mods[n].files);
}

function scaffoldOf(entry) {
    const mods = entry.pkg.manifest.modules;
    return [BASE, ...entry.modules].flatMap((n) => mods[n].scaffold.map((path) => ({ path, module: n })));
}

/** Docs into `.toolhub/docs/<id>/`, and a short always-loaded rule that points Claude at them. */
function writeDocsAndRule(project, entry) {
    if (project.dryRun) return;
    const m = entry.pkg.manifest;
    const docsDir = join(project.dir, ".toolhub", "docs", m.id);
    rmSync(docsDir, { recursive: true, force: true });
    const src = join(entry.pkg.dir, "docs");
    if (existsSync(src)) for (const name of readdirSync(src)) copyFile(join(src, name), join(docsDir, name));
    const mods = [...entry.modules].sort();
    const lines = [
        `# ${m.name} ${m.version} — installed by ToolHub`,
        "",
        m.summary,
        "",
        `- Modules: ${mods.length ? mods.join(", ") : "—"}`,
        `- Before integrating or changing it, read \`.toolhub/docs/${m.id}/${m.docs.integration ?? "INTEGRATION.md"}\`${m.docs.extra?.length ? ` (and ${m.docs.extra.map((e) => `\`${e}\``).join(", ")} there)` : ""}.`,
        "- Its files are tracked in `.toolhub.json`. A real fix to them is fine (`toolhub push` takes it back to the tool); anything game-specific goes into the project's own files.",
    ];
    if (m.next?.length) lines.push("", "## Integration steps", "", ...m.next.map((s) => `- ${s}`));
    const rule = join(project.dir, ".claude", "rules", `toolhub-${m.id}.md`);
    mkdirSync(dirname(rule), { recursive: true });
    writeFileSync(rule, `${lines.join("\n")}\n`);
}

function apply(project, entries, report, { onlyNew = false } = {}) {
    for (const entry of entries.values()) {
        const m = entry.pkg.manifest;
        for (const path of filesOf(entry)) {
            if (onlyNew && project.lock.files[path]) continue;
            track(project, entry.pkg, path, report);
        }
        for (const { path } of scaffoldOf(entry)) {
            if (existsSync(join(project.dir, path))) continue;
            project.copy(join(entry.pkg.dir, "scaffold", path), path);
            report.scaffolded.push(path);
        }
        const before = project.lock.tools[m.id];
        project.lock.tools[m.id] = { version: m.version, modules: [...entry.modules].sort() };
        writeDocsAndRule(project, entry);
        const added = [...entry.modules].filter((n) => !before?.modules.includes(n));
        report.tools.push(`${m.id}@${m.version}${before ? (before.version !== m.version ? ` (was ${before.version})` : "") : " (new)"}${added.length ? ` +${added.join(", +")}` : ""}`);
    }
}

/** "Used in" on the tool's page: one row per tool installed or updated, best effort. */
async function reportInstalls(project, entries) {
    if (!isRemote() || project.dryRun) return;
    const rows = [...entries.values()].map((e) => ({ tool_id: e.pkg.manifest.id, version: e.pkg.manifest.version, project: basename(project.dir) }));
    try { await rest("installs", { method: "POST", body: rows }); } catch { /* offline or not signed in: installing still worked */ }
}

export async function cmdAdd(project, specs) {
    if (!specs.length) throw new Error("usage: toolhub add <id[@version][=module,…]>…");
    const entries = await plan(project, specs);
    const report = { tools: [], copied: [], scaffolded: [], skipped: [] };
    apply(project, entries, report);
    project.save();
    await reportInstalls(project, entries);
    print(report, project.dryRun);
    for (const entry of entries.values()) {
        const m = entry.pkg.manifest;
        if (!entry.fresh) continue;
        if (m.next?.length) console.log(`\n${m.id} — next:\n${m.next.map((s) => `  • ${s}`).join("\n")}`);
        const suggests = (m.suggests ?? []).filter((s) => !project.lock.tools[parseSpec(s).id]);
        if (suggests.length) console.log(`  goes well with: ${suggests.join(", ")}`);
    }
}

export async function cmdUpdate(project, ids) {
    const names = ids.length ? ids : Object.keys(project.lock.tools);
    for (const id of names) if (!project.lock.tools[id]) throw new Error(`${id} is not installed`);
    const entries = await plan(project, names.map((id) => ({ id, version: null, modules: null })), new Set(names));
    const report = { tools: [], copied: [], scaffolded: [], skipped: [], "gone upstream": [] };
    for (const [id, entry] of entries) {
        if (!names.includes(id)) continue;
        for (const [path, file] of Object.entries(project.lock.files)) {
            if (file.tool !== id) continue;
            const state = stateOf(project, path, file, entry.pkg);
            if (state === "upstream" || state === "missing") {
                project.copy(upstreamFile(entry.pkg, path), path);
                file.hash = hashOf(upstreamFile(entry.pkg, path));
                report.copied.push(path);
            } else if (state === "in-sync") {
                file.hash = hashOf(upstreamFile(entry.pkg, path));
            } else if (state === "conflict" || state === "local") {
                report.skipped.push(`${path} (${state} — merge by hand, then toolhub resolve)`);
            } else if (state === "gone-upstream") {
                report["gone upstream"].push(`${path} (no longer in ${id}@${entry.pkg.manifest.version} — delete it if nothing uses it)`);
            }
        }
    }
    apply(project, entries, report, { onlyNew: true }); // files new in this version, new dependencies, lock and docs
    project.save();
    await reportInstalls(project, entries);
    print(report, project.dryRun);
}

export async function cmdStatus(project, all) {
    const { lock } = project;
    if (!Object.keys(lock.tools).length) return console.log("nothing installed — toolhub add <tool>");
    const latest = {};
    for (const [id, tool] of Object.entries(lock.tools)) {
        let pkg;
        try { pkg = await loadPackage(id); } catch { pkg = null; }
        latest[id] = pkg;
        const note = !pkg ? "not in the registry" : pkg.manifest.version === tool.version ? "latest" : `→ ${pkg.manifest.version} available`;
        console.log(`${id}@${tool.version} (${note})  ${tool.modules.length ? tool.modules.join(", ") : ""}`);
    }
    const groups = {};
    for (const [path, file] of Object.entries(lock.files)) {
        const pkg = latest[file.tool];
        if (!pkg) continue;
        const state = stateOf(project, path, file, pkg);
        (groups[state] ??= []).push(file.divergent ? `${path} — ${file.divergent}` : `${path}  (${file.tool})`);
    }
    for (const state of ["conflict", "local", "upstream", "in-sync", "missing", "gone-upstream", "divergent", "clean"]) {
        const files = groups[state];
        if (!files) continue;
        if (state === "clean" && !all) {
            console.log(`clean: ${files.length} file(s)`);
            continue;
        }
        console.log(`${state}:`);
        for (const f of files) console.log(`  ${f}`);
    }
}

async function trackedEntry(project, path) {
    const file = project.lock.files[path];
    if (!file) throw new Error(`${path} is not tracked`);
    const tool = project.lock.tools[file.tool];
    return { file, pkg: await loadPackage(file.tool, tool.version) };
}

/**
 * Copies a local fix back into the tool's source folder (recorded at pack time). The base stays
 * as it was, so the file reads `local` until the author packs a version that contains the fix —
 * then `update` sees it as in-sync. Updating the base here would make `update` undo the fix.
 */
export async function cmdPush(project, paths) {
    for (const path of paths) {
        const { file, pkg } = await trackedEntry(project, path);
        const m = pkg.manifest;
        if (typeof m.push === "string") throw new Error(`${m.id} does not take pushes: ${m.push}`);
        if (file.divergent) throw new Error(`${path} is marked divergent: ${file.divergent}`);
        const state = stateOf(project, path, file, pkg);
        if (state !== "local") throw new Error(`${path} is ${state}; only a change made only here can be pushed`);
        const target = join(m.source.path, m.origin[path]);
        if (!existsSync(m.source.path)) throw new Error(`the source of ${m.id} (${m.source.path}) is not on this machine`);
        if (!project.dryRun) copyFile(join(project.dir, path), target);
        console.log(`pushed ${path} → ${target}`);
    }
    console.log("Commit it in the tool's repo, bump its version and toolhub pack — then toolhub update here.");
}

export async function cmdResolve(project, paths) {
    for (const path of paths) {
        const { file, pkg } = await trackedEntry(project, path);
        // The project's copy now contains upstream's changes; what is left over is its own.
        file.hash = hashOf(upstreamFile(pkg, path));
        console.log(`resolved ${path}`);
    }
    project.save();
}

export function cmdDiverge(project, path, reason, on) {
    const file = project.lock.files[path];
    if (!file) throw new Error(`${path} is not tracked`);
    if (on) file.divergent = reason || "deliberate local difference";
    else delete file.divergent;
    project.save();
    console.log(`${path}: ${on ? `divergent — ${file.divergent}` : "tracked normally again"}`);
}

export async function cmdRemove(project, id) {
    const tool = project.lock.tools[id];
    if (!tool) throw new Error(`${id} is not installed`);
    const dependents = [];
    for (const other of Object.keys(project.lock.tools)) {
        if (other === id) continue;
        try {
            const m = (await loadPackage(other, project.lock.tools[other].version)).manifest;
            const needs = [...(m.requires ?? []), ...project.lock.tools[other].modules.flatMap((n) => m.modules[n]?.requires ?? []).filter((r) => r.startsWith("tool:")).map((r) => r.slice(5))];
            if (needs.some((s) => parseSpec(s).id === id)) dependents.push(other);
        } catch { /* not resolvable: does not block removal */ }
    }
    if (dependents.length) throw new Error(`${id} is needed by ${dependents.join(", ")}`);
    const report = { deleted: [], kept: [] };
    for (const [path, file] of Object.entries(project.lock.files)) {
        if (file.tool !== id) continue;
        const local = hashOf(join(project.dir, path));
        if (local !== null && local !== file.hash) {
            report.kept.push(`${path} (changed here — delete by hand if it is not needed)`);
        } else {
            if (!project.dryRun && local !== null) rmSync(join(project.dir, path));
            report.deleted.push(path);
        }
        delete project.lock.files[path];
    }
    delete project.lock.tools[id];
    if (!project.dryRun) {
        rmSync(join(project.dir, ".toolhub", "docs", id), { recursive: true, force: true });
        rmSync(join(project.dir, ".claude", "rules", `toolhub-${id}.md`), { force: true });
    }
    project.save();
    print(report, project.dryRun);
    console.log("Scaffolded files belong to the project and were left alone.");
}
