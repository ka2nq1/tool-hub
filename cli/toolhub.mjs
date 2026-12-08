#!/usr/bin/env node
/**
 * toolhub — the ToolHub command line.
 *
 * Account:
 *   toolhub login | logout | whoami          Google sign-in (@hitplay.games) in the browser
 *
 * Authoring a tool (in its folder):
 *   toolhub create <id> [--dir <parent>]     new tool from the template (code, docs, demo)
 *   toolhub check [dir]                      manifest, files, docs, demo, preview
 *   toolhub preview [dir]                    cover + loop for the catalog card, shot from the demo
 *   toolhub publish [dir] [--no-demo]        this version (with its demo) → ToolHub; a new id is yours
 *   toolhub pack [dir] [--demo] [--force]    this version → local registry, to try it first
 *
 * The catalog:
 *   toolhub list | search <words> | info <id>[@version]
 *
 * In a project (a playable; --project <dir>, default: here):
 *   toolhub add <id[@version][=module,…]>…   several at once; dependencies come along
 *   toolhub add --pack <pack-id>             a set picked in the catalog
 *     --set [<id>.]<setting>=<value>          a tool's install setting, e.g. --set path-editor.hotkey=KeyB
 *     --preset <n>                            a preset from the online VFX lab: its effect + the tuned JSON
 *   toolhub presets <effect> [--json]         the team's VFX presets for an effect
 *   toolhub presets save <effect> <name> [--private] < config.json   save (over) your preset
 *   toolhub status [--all]
 *   toolhub update [id…]
 *   toolhub push <file…> [--source <dir>]    a fix made here → the tool's source folder
 *   toolhub resolve <file…>                  after merging a conflict by hand
 *   toolhub diverge <file> <reason…> | undiverge <file>
 *   toolhub remove <id>
 *   toolhub adopt [--remove-kit]             take over a playable installed with playable-kit (.kit.json)
 *   --dry-run on anything that writes
 *
 * Module selection: `vfx-lab` = its default modules; `vfx-lab=lab,firepit,sky` = exactly those
 * (plus what they require); `*` = the defaults. Spec: docs/manifest.md.
 *
 * TOOLHUB_LOCAL=1 works with the local registry (~/.toolhub/registry) instead of the server.
 */

import { cpSync, existsSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { check, pack } from "./lib/pack.mjs";
import { cmdPresets, cmdPresetSave, PRESET_TOOL } from "./lib/presets.mjs";
import { cmdAdd, cmdAdopt, cmdDiverge, cmdPush, cmdRemove, cmdResolve, cmdStatus, cmdUpdate, openProject } from "./lib/project.mjs";
import { isRemote, login, logout, rest as hubRest, session } from "./lib/hub.mjs";
import { preview } from "./lib/preview.mjs";
import { publish } from "./lib/publish.mjs";
import { listPackages, loadPackage, registryRoot } from "./lib/registry.mjs";
import { parseSpec } from "./lib/util.mjs";

const HUB_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const argv = process.argv.slice(2);
const flags = new Map();
const args = [];
for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) args.push(a);
    else if (a === "--set" || a === "--preset") flags.set(a, [...(flags.get(a) ?? []), argv[++i]]);
    else if (["--project", "--dir", "--pack", "--source"].includes(a)) flags.set(a, argv[++i]);
    else flags.set(a, true);
}
const dryRun = flags.has("--dry-run");

function cmdCreate(id) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id ?? "")) throw new Error("usage: toolhub create <id> — lowercase letters, digits, dashes");
    const target = resolve(flags.get("--dir") ?? ".", id);
    if (existsSync(target)) throw new Error(`${target} already exists`);
    const name = id.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    const camel = id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
    const pascal = camel[0].toUpperCase() + camel.slice(1);
    cpSync(join(HUB_ROOT, "templates", "tool"), target, { recursive: true });
    const fill = (dir) => {
        for (const name0 of readdirSync(dir)) {
            let full = join(dir, name0);
            if (name0.includes("__ID__")) {
                const renamed = join(dir, name0.replaceAll("__ID__", id));
                renameSync(full, renamed);
                full = renamed;
            }
            if (statSync(full).isDirectory()) fill(full);
            else if (/\.(json|md|ts|html|css)$/.test(full)) {
                const text = readFileSync(full, "utf8").replaceAll("__ID__", id).replaceAll("__NAME__", name).replaceAll("__PASCAL__", pascal).replaceAll("__CAMEL__", camel);
                writeFileSync(full, text);
            }
        }
    };
    fill(target);
    console.log(`created ${target}
next: npm install · write the tool in files/ · npm run demo · fill INTEGRATION.md and the TODOs · toolhub check · toolhub pack --demo
guide: ${join(HUB_ROOT, "docs", "adding-a-tool.md")}`);
}

function cmdCheck(dir) {
    const { source, errors, warnings, files, scaffold } = check(dir);
    const m = source.manifest;
    console.log(`${m.id}@${m.version} — ${files.length} files, ${scaffold.length} scaffold, ${Object.keys(m.modules).length} modules, demo: ${m.demo ? m.demo.dir : "none"}`);
    for (const w of warnings) console.log(`warning: ${w}`);
    for (const e of errors) console.log(`error: ${e}`);
    if (errors.length) process.exitCode = 1;
    else console.log("ok — toolhub pack");
}

function summaryLine(t) {
    return `${t.id.padEnd(14)} ${String(t.version).padEnd(8)} ${t.kind.padEnd(8)} ${t.modules.length ? `${t.modules.length} modules  ` : ""}${t.summary}${t.versions > 1 ? `  [${t.versions} versions]` : ""}`;
}

async function cmdList(words) {
    const all = await listPackages();
    if (!all.length) return console.log(isRemote() ? "nothing published yet — toolhub publish in a tool's folder" : `the local registry is empty (${registryRoot()}) — toolhub pack`);
    const q = words.map((w) => w.toLowerCase());
    const hits = all.filter((t) => {
        const text = [t.id, t.name, t.summary, ...(t.tags ?? []), ...t.modules].join(" ").toLowerCase();
        return q.every((w) => text.includes(w));
    });
    for (const p of hits) console.log(summaryLine(p));
    if (!hits.length) console.log("nothing found");
}

async function cmdInfo(specText) {
    const spec = parseSpec(specText ?? "");
    const { manifest: m, dir } = await loadPackage(spec.id, spec.version);
    console.log(`${m.name} — ${m.id}@${m.version} (${m.kind})\n${m.summary}\n`);
    if (m.requires?.length) console.log(`requires: ${m.requires.join(", ")}`);
    if (m.suggests?.length) console.log(`goes well with: ${m.suggests.join(", ")}`);
    console.log(`demo: ${m.demo} · docs: ${join(dir, "docs")}`);
    const groups = {};
    for (const [name, mod] of Object.entries(m.modules)) if (name) (groups[mod.group || "Modules"] ??= []).push([name, mod]);
    for (const [group, mods] of Object.entries(groups)) {
        console.log(`\n${group}:`);
        for (const [name, mod] of mods) {
            const marks = [mod.default ? "default" : "", mod.auto.length ? `auto with ${mod.auto.join(" + ")}` : ""].filter(Boolean).join(", ");
            console.log(`  ${name.padEnd(26)} ${mod.summary}${marks ? `  (${marks})` : ""}`);
        }
    }
    if (m.shortFamily) console.log(`\nshort names: "${m.shortFamily}/x" can be written "x" — toolhub add ${m.id}=lab,x,y`);
}

/** The project's installed version of a tool, if any (no error outside a project). */
function installedVersion(id) {
    try { return JSON.parse(readFileSync(resolve(flags.get("--project") ?? ".", ".toolhub.json"), "utf8")).tools?.[id]?.version ?? null; } catch { return null; }
}
const project = () => openProject(resolve(flags.get("--project") ?? "."), dryRun);

async function packSpecs(specs) {
    const id = flags.get("--pack");
    if (!id) return specs;
    const [row] = await hubRest(`packs?id=eq.${encodeURIComponent(id)}&select=specs`);
    if (!row) throw new Error(`no pack "${id}"`);
    console.log(`pack ${id}: ${row.specs.join(" ")}`);
    return [...row.specs, ...specs];
}

const [command, ...rest] = args;
try {
    switch (command) {
        case "login": { const s = await login(); console.log(`signed in as ${s.email}`); break; }
        case "logout": logout(); console.log("signed out"); break;
        case "whoami": { const s = await session(); console.log(`${s.email} · ${isRemote() ? "hub" : "local registry (TOOLHUB_LOCAL)"}`); break; }
        case "create": cmdCreate(rest[0]); break;
        case "check": cmdCheck(rest[0] ?? "."); break;
        case "pack": pack(rest[0] ?? ".", { demo: flags.has("--demo"), force: flags.has("--force") }); break;
        case "publish": await publish(rest[0] ?? ".", { demo: !flags.has("--no-demo") }); break;
        case "preview": await preview(rest[0] ?? "."); break;
        case "list": await cmdList([]); break;
        case "search": await cmdList(rest); break;
        case "info": await cmdInfo(rest[0]); break;
        case "add": await cmdAdd(project(), await packSpecs(rest), { settings: flags.get("--set") ?? [], presets: flags.get("--preset") ?? [] }); break;
        case "presets":
            if (rest[0] === "save") await cmdPresetSave(rest[1], rest.slice(2).join(" "), { isPrivate: flags.has("--private"), version: installedVersion(PRESET_TOOL) });
            else await cmdPresets(rest[0], { json: flags.has("--json") });
            break;
        case "status": await cmdStatus(project(), flags.has("--all")); break;
        case "update": await cmdUpdate(project(), rest); break;
        case "push": await cmdPush(project(), rest, { source: flags.get("--source") }); break;
        case "resolve": await cmdResolve(project(), rest); break;
        case "diverge": cmdDiverge(project(), rest[0], rest.slice(1).join(" "), true); break;
        case "undiverge": cmdDiverge(project(), rest[0], "", false); break;
        case "remove": await cmdRemove(project(), rest[0]); break;
        case "adopt": await cmdAdopt(project(), { removeKit: flags.has("--remove-kit") }); break;
        default:
            console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("*/")[0].replace(/^#!.*\n\/\*\*\n/, "").replace(/^ \* ?/gm, ""));
            if (command && command !== "help") process.exitCode = 1;
    }
} catch (err) {
    console.error(`toolhub: ${err.message}`);
    process.exit(1);
}
