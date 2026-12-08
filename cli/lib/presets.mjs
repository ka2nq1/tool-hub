/**
 * VFX presets from the online lab (ToolHub → VFX lab): `toolhub add --preset <id>` installs the
 * preset's effect (`vfx-lab=effect/<effect>`) and writes the tuned values into its JSON config.
 * The config file then differs from the kit on purpose, so it is marked divergent: updates leave
 * it alone and `toolhub push` never takes it back to the kit.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { rest } from "./hub.mjs";

export const PRESET_TOOL = "vfx-lab";
export const presetFile = (effect) => `src/vfx/effects/${effect}/${effect}-vfx.json`;

export async function fetchPresets(ids) {
    if (!ids.length) return [];
    for (const id of ids) if (!/^\d+$/.test(id)) throw new Error(`--preset ${id}: expected a preset number (ToolHub → VFX lab)`);
    const rows = await rest(`vfx_presets?id=in.(${ids.join(",")})&select=id,effect,name,config`);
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

export function applyPresets(project, presets, report) {
    for (const p of presets) {
        const path = presetFile(p.effect);
        report.presets.push(`${path} ← "${p.name}" (#${p.id})`);
        if (project.dryRun) continue;
        const abs = join(project.dir, path);
        if (!existsSync(abs)) throw new Error(`${path} is missing — is vfx-lab=effect/${p.effect} installed?`);
        writeFileSync(abs, `${JSON.stringify(merge(JSON.parse(readFileSync(abs, "utf8")), p.config), null, 4)}\n`);
        const file = project.lock.files[path];
        if (file) file.divergent = `preset "${p.name}" #${p.id} from the ToolHub VFX lab`;
    }
}
