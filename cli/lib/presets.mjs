/**
 * VFX presets from the online lab (ToolHub → VFX lab): `toolhub add --preset <id>` installs the
 * preset's effect (`vfx-lab=effect/<effect>`) and writes the tuned values into its JSON config.
 * The config file then differs from the kit on purpose, so it is marked divergent: updates leave
 * it alone and `toolhub push` never takes it back to the kit.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rest, session } from "./hub.mjs";

export const PRESET_TOOL = "vfx-lab";
export const presetFile = (effect) => `src/vfx/effects/${effect}/${effect}-vfx.json`;

export async function fetchPresets(ids) {
    if (!ids.length) return [];
    for (const id of ids) if (!/^\d+$/.test(id)) throw new Error(`--preset ${id}: expected a preset number (ToolHub → VFX lab)`);
    const rows = await rest(`vfx_presets?id=in.(${ids.join(",")})&select=id,effect,name,config,version`);
    const missing = ids.filter((id) => !rows.some((r) => String(r.id) === id));
    if (missing.length) throw new Error(`no preset ${missing.join(", ")} (deleted, or private to someone else)`);
    return rows;
}

/** Values from `from` over `into`, key by key; `$`-keys (comments) and keys `from` lacks stay. */
function merge(into, from) {
    if (!into || typeof into !== "object" || Array.isArray(into) || !from || typeof from !== "object" || Array.isArray(from)) return from;
    const out = { ...into };
    for (const [k, v] of Object.entries(from)) if (!k.startsWith("$")) out[k] = merge(into[k], v);
    return out;
}

const withoutAnchor = ({ anchor: _, ...rest }) => rest;

export function applyPresets(project, presets, report) {
    for (const p of presets) {
        const path = presetFile(p.effect);
        if (p.version && p.version !== project.lock.tools[PRESET_TOOL]?.version) report.presets.push(`#${p.id} was tuned in vfx-lab ${p.version}; values the installed effect no longer has are ignored`);
        report.presets.push(`${path} ← "${p.name}" (#${p.id})`);
        if (project.dryRun) continue;
        const abs = join(project.dir, path);
        if (!existsSync(abs)) throw new Error(`${path} is missing — is vfx-lab=effect/${p.effect} installed?`);
        writeFileSync(abs, `${JSON.stringify(merge(JSON.parse(readFileSync(abs, "utf8")), p.config), null, 4)}\n`);
        const file = project.lock.files[path];
        if (file) file.divergent = `preset "${p.name}" #${p.id} from the ToolHub VFX lab`;
        // A map effect's starting settings (the playable's own file, from vfx-lab=map/<id>) get the look too.
        const defaults = join(project.dir, `src/resources/editor/defaults/${p.effect}.json`);
        if (existsSync(defaults)) {
            writeFileSync(defaults, `${JSON.stringify(merge(JSON.parse(readFileSync(defaults, "utf8")), withoutAnchor(p.config)), null, 4)}\n`);
            report.presets.push(`src/resources/editor/defaults/${p.effect}.json ← "${p.name}" (new map points start with it)`);
        }
    }
}

/** `toolhub presets <effect> [--json]`: the team's presets for an effect (and the caller's private ones). */
export async function cmdPresets(effect, { json = false } = {}) {
    if (!effect) throw new Error("usage: toolhub presets <effect> [--json] | toolhub presets save <effect> <name> [--private] < config.json");
    const rows = await rest(`vfx_presets?effect=eq.${encodeURIComponent(effect)}&select=id,effect,name,config,public,version,updated_at,author:profiles!vfx_presets_author_id_fkey(name)&order=updated_at.desc`);
    if (json) return void process.stdout.write(JSON.stringify(rows));
    if (!rows.length) return void console.log(`no presets for ${effect} — make one at ToolHub → VFX lab`);
    for (const r of rows) console.log(`#${r.id}  ${r.name}${r.public ? "" : " (private)"}  — ${r.author?.name ?? "?"}, ${r.updated_at.slice(0, 10)}`);
}

/** `toolhub presets save <effect> <name> [--private]`, config JSON on stdin: saves over the caller's preset of that name. */
export async function cmdPresetSave(effect, name, { isPrivate = false, version = null } = {}) {
    if (!effect || !name) throw new Error("usage: toolhub presets save <effect> <name> [--private] < config.json");
    const chunks = [];
    for await (const c of process.stdin) chunks.push(c);
    const config = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    delete config.anchor; // a map effect's placement, not part of the effect's look
    const s = await session();
    const [row] = await rest("vfx_presets?on_conflict=effect,name,author_id&select=id,name", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=representation",
        body: { effect, name, config, public: !isPrivate, version, author_id: s.user.id, updated_at: new Date().toISOString() },
    });
    process.stdout.write(`${JSON.stringify(row)}\n`);
}
