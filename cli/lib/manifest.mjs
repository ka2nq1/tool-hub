/**
 * The source manifest (`toolhub.json` next to a tool's code) and what it expands to.
 *
 * A source manifest maps the author's folders onto playable paths (`files`, `scaffold`, per-module
 * `files`), wherever the author keeps them. `expand()` turns it into a flat, checked list — every
 * file with its playable path and owning module — which is what `pack` writes into a package.
 * Spec: docs/manifest.md.
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { posix, readJson, SEMVER, walk } from "./util.mjs";

export const MANIFEST = "toolhub.json";
export const KINDS = ["runtime", "editor", "build", "skill", "mixed"];
const ID = /^[a-z0-9][a-z0-9-]*$/;
const MODULE = /^[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)?$/;
export const BASE = ""; // the module name of files every install gets

export function findManifest(dir) {
    const file = resolve(dir, MANIFEST);
    if (!existsSync(file)) throw new Error(`no ${MANIFEST} in ${resolve(dir)}`);
    return file;
}

/**
 * Translations of what the hub shows (the tool's own language is English): i18n/<lang>.json next to
 * toolhub.json — { name?, summary?, description?, groups?: {group: text}, modules?: {module: summary} }
 * — and i18n/README.<lang>.md for the detailed description. Code and INTEGRATION.md stay English.
 */
export const I18N_KEYS = ["name", "summary", "description", "groups", "modules", "settings"];
function loadI18n(root, m) {
    const out = { ...(m.i18n ?? {}) };
    const dir = join(root, "i18n");
    if (!existsSync(dir)) return out;
    for (const file of readdirSync(dir)) {
        const json = /^([a-z]{2})\.json$/.exec(file);
        const readme = /^README\.([a-z]{2})\.md$/.exec(file);
        if (json) out[json[1]] = { ...out[json[1]], ...readJson(join(dir, file)) };
        if (readme) out[readme[1]] = { ...out[readme[1]], readme: readFileSync(join(dir, file), "utf8") };
    }
    return out;
}

/** Defaults the conventions fill in, so a tool made from the template needs almost nothing. */
export function loadSource(dir) {
    const file = findManifest(dir);
    const root = dirname(file);
    const m = readJson(file);
    m.docs = { readme: "README.md", integration: "INTEGRATION.md", changelog: "CHANGELOG.md", extra: [], ...m.docs };
    if (!m.files && !m.modules && existsSync(join(root, "files"))) m.files = [{ from: "files", to: "" }];
    m.files ??= [];
    m.scaffold ??= [];
    m.modules ??= {};
    m.requires ??= [];
    m.suggests ??= [];
    m.next ??= [];
    if (m.demo === undefined && existsSync(join(root, "demo", "index.html"))) {
        m.demo = { dir: "demo", build: "npx vite build --base ./", out: "dist" };
    }
    m.preview ??= m.demo ? posix(join(m.demo.dir === "." ? "" : m.demo.dir, "preview")) : "preview";
    m.i18n = loadI18n(root, m);
    return { root, manifest: m };
}

function expandMapping(root, mapping, where, errors) {
    const src = resolve(root, mapping.from);
    if (!existsSync(src)) {
        errors.push(`${where}: "${mapping.from}" does not exist`);
        return [];
    }
    const to = posix(mapping.to ?? "").replace(/^\.?\/?/, "").replace(/\/$/, "");
    if (!statSync(src).isDirectory()) return [{ src, to: to || posix(relative(root, src)) }];
    const exclude = (mapping.exclude ?? []).map((e) => posix(e).replace(/\/$/, ""));
    return walk(src)
        .map((file) => posix(relative(src, file)))
        .filter((rel) => !exclude.some((e) => rel === e || rel.startsWith(`${e}/`)))
        .map((rel) => ({ src: join(src, rel), to: to ? `${to}/${rel}` : rel }));
}

/**
 * Checks the manifest and lists what it installs. Returns { errors, warnings, files, scaffold };
 * `files` / `scaffold` are [{ src, to, module }] with `module` = BASE for the always-installed part.
 */
export function expand({ root, manifest: m }) {
    const errors = [], warnings = [];
    if (!ID.test(m.id ?? "")) errors.push(`id: "${m.id}" — lowercase letters, digits and dashes`);
    if (!m.name) errors.push("name is missing");
    if (m.requires?.length) errors.push(`requires: ${JSON.stringify(m.requires)} — tools are self-contained and never require another tool; ship the files it needs, or move it to "suggests"`);
    if (!SEMVER.test(m.version ?? "")) errors.push(`version: "${m.version}" is not semver (1.2.3)`);
    if (!m.summary) errors.push("summary is missing — one line, shown on the catalog card");
    else if (m.summary.length > 240) warnings.push("summary is over 240 characters — the card cuts it");
    for (const [key, value] of Object.entries({ summary: m.summary, next: m.next, name: m.name })) {
        if (JSON.stringify(value ?? "").includes("TODO")) errors.push(`${key} still has a TODO from the template`);
    }
    const integration = resolve(root, m.docs.integration);
    if (existsSync(integration) && readFileSync(integration, "utf8").includes("TODO")) warnings.push(`${m.docs.integration} still has TODOs`);
    if (m.description && m.description.length > 700) warnings.push("description is over 700 characters — keep it short; the long story belongs in the README");
    for (const [lang, tr] of Object.entries(m.i18n ?? {})) {
        if (lang === "en") errors.push("i18n/en — English is the manifest itself; translations are other languages");
        for (const key of Object.keys(tr)) if (![...I18N_KEYS, "readme"].includes(key)) errors.push(`i18n/${lang}: unknown key "${key}" (${I18N_KEYS.join(", ")})`);
        for (const name of Object.keys(tr.modules ?? {})) if (!(m.modules ?? {})[name]) warnings.push(`i18n/${lang}: module "${name}" does not exist`);
        if (tr.summary?.length > 240) warnings.push(`i18n/${lang}: summary is over 240 characters — the card cuts it`);
    }
    for (const [name, s] of Object.entries(m.settings ?? {})) {
        if (!/^[a-z][\w-]*$/.test(name)) errors.push(`settings.${name}: lowercase name (letters, digits, - and _)`);
        if (!["key", "text"].includes(s.type)) errors.push(`settings.${name}.type: "key" (a KeyboardEvent.code such as KeyV) or "text"`);
        if (!s.label) errors.push(`settings.${name}.label: what it is for, shown on the tool's page`);
        if (s.type === "key" && !/^[A-Z][A-Za-z0-9]+$/.test(s.default ?? "")) errors.push(`settings.${name}.default: a KeyboardEvent.code such as "KeyV"`);
    }
    if (!m.i18n?.uk) warnings.push("not localized — add i18n/uk.json (name, summary, description, groups, modules) and optionally i18n/README.uk.md; the hub marks the tool “EN only” until then");
    if (!m.description) warnings.push("no description — a few sentences shown on the tool page above the collapsed README");
    if (!KINDS.includes(m.kind)) errors.push(`kind: "${m.kind}" — one of ${KINDS.join(", ")}`);
    if (!existsSync(resolve(root, m.docs.integration))) errors.push(`docs.integration: ${m.docs.integration} is missing — Claude Code integrates from it`);
    for (const key of ["readme", "changelog"]) {
        if (!existsSync(resolve(root, m.docs[key]))) warnings.push(`docs.${key}: ${m.docs[key]} is missing`);
    }
    for (const extra of m.docs.extra) if (!existsSync(resolve(root, extra))) errors.push(`docs.extra: ${extra} is missing`);
    if (m.demo && !existsSync(resolve(root, m.demo.dir))) errors.push(`demo.dir: ${m.demo.dir} is missing`);
    if (!m.demo) warnings.push("no demo — the catalog page will show only the preview and docs");
    if (!["webp", "png", "jpg"].some((ext) => existsSync(resolve(root, m.preview, `cover.${ext}`)))) {
        warnings.push(`no ${m.preview}/cover.jpg (or .webp, .png) — the catalog card will have no picture; toolhub preview makes one`);
    }

    const files = [], scaffold = [];
    const add = (list, target, module, where) => {
        for (const mapping of list) for (const f of expandMapping(root, mapping, where, errors)) target.push({ ...f, module });
    };
    add(m.files, files, BASE, "files");
    add(m.scaffold, scaffold, BASE, "scaffold");
    const names = Object.keys(m.modules);
    for (const [name, mod] of Object.entries(m.modules)) {
        if (!MODULE.test(name)) errors.push(`module "${name}": lowercase, digits, dashes, at most one "/"`);
        add(mod.files ?? [], files, name, `modules.${name}.files`);
        add(mod.scaffold ?? [], scaffold, name, `modules.${name}.scaffold`);
        for (const r of [...(mod.requires ?? []), ...(mod.auto ?? [])]) {
            if (r.startsWith("tool:")) errors.push(`module "${name}": "${r}" — tools are self-contained and never require another tool; ship the files it needs, or name the other tool in "suggests"`);
            else if (!names.includes(r)) errors.push(`module "${name}": unknown module "${r}"`);
        }
    }
    if (m.shortFamily && !names.some((n) => n.startsWith(`${m.shortFamily}/`))) errors.push(`shortFamily: no module "${m.shortFamily}/…"`);

    const owner = new Map();
    for (const f of [...files, ...scaffold]) {
        const prev = owner.get(f.to);
        if (prev !== undefined && prev !== f.module) errors.push(`${f.to} is installed by both "${prev || "(base)"}" and "${f.module || "(base)"}"`);
        owner.set(f.to, f.module);
    }
    if (!files.length && !scaffold.length) errors.push("the tool installs no files");
    return { errors, warnings, files, scaffold };
}
