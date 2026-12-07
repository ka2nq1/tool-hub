/**
 * The browser's copy of the CLI's install planner (cli/lib/project.mjs → plan), for the ZIP
 * download: which modules of which tools a set of specs needs, dependencies included.
 * Keep the two in step.
 */
import type { Manifest } from "./types";

export interface Spec { id: string; version: string | null; modules: string[] | null }

export function parseSpec(spec: string): Spec {
    const m = /^([a-z0-9][a-z0-9-]*)(?:@([^=]+))?(?:=(.*))?$/.exec(spec);
    if (!m) throw new Error(`bad tool spec "${spec}"`);
    return { id: m[1], version: m[2] ?? null, modules: m[3] ? m[3].split(",").filter(Boolean) : null };
}

export function expandModuleNames(m: Manifest, names: string[]): string[] {
    const all = Object.keys(m.modules).filter(Boolean);
    return names.flatMap((n) => {
        if (n === "*") return all.filter((a) => m.modules[a].default);
        if (all.includes(n)) return [n];
        if (m.shortFamily && all.includes(`${m.shortFamily}/${n}`)) return [`${m.shortFamily}/${n}`];
        throw new Error(`${m.id} has no module "${n}"`);
    });
}

export interface PlanEntry { manifest: Manifest; modules: Set<string> }

export async function plan(specs: string[], load: (id: string, version: string | null) => Promise<Manifest>): Promise<Map<string, PlanEntry>> {
    const out = new Map<string, PlanEntry>();
    const queue = specs.map(parseSpec);
    const add = (entry: PlanEntry, names: string[]) => {
        const stack = [...names];
        while (stack.length) {
            const name = stack.pop()!;
            if (entry.modules.has(name)) continue;
            entry.modules.add(name);
            for (const r of entry.manifest.modules[name].requires) {
                if (r.startsWith("tool:")) queue.push(parseSpec(r.slice(5)));
                else stack.push(r);
            }
        }
    };
    let changed = true;
    while (changed) {
        while (queue.length) {
            const spec = queue.shift()!;
            let entry = out.get(spec.id);
            if (!entry) {
                const manifest = await load(spec.id, spec.version);
                entry = { manifest, modules: new Set() };
                out.set(spec.id, entry);
                for (const r of manifest.requires ?? []) queue.push(parseSpec(r));
                if (!spec.modules) add(entry, expandModuleNames(manifest, ["*"]));
            }
            if (spec.modules) add(entry, expandModuleNames(entry.manifest, spec.modules));
        }
        changed = false;
        for (const entry of out.values()) {
            for (const [name, mod] of Object.entries(entry.manifest.modules)) {
                if (!name || entry.modules.has(name) || !mod.auto?.length) continue;
                if (mod.auto.every((a) => entry.modules.has(a))) { add(entry, [name]); changed = true; }
            }
        }
    }
    return out;
}

/** The shortest spec for a module selection: defaults → bare id. */
export function specFor(m: Manifest, selected: Set<string>): string {
    const defaults = Object.keys(m.modules).filter((n) => n && m.modules[n].default);
    const named = Object.keys(m.modules).filter(Boolean);
    if (!named.length) return m.id;
    const same = defaults.length === selected.size && defaults.every((d) => selected.has(d));
    if (same) return m.id;
    const short = (n: string) => (m.shortFamily && n.startsWith(`${m.shortFamily}/`) ? n.slice(m.shortFamily.length + 1) : n);
    // Lab entries and other auto modules come along by themselves: leave them out of the command.
    const explicit = [...selected].filter((n) => !m.modules[n]?.auto?.length).map(short);
    return `${m.id}=${explicit.join(",")}`;
}
