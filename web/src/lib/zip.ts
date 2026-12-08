/**
 * "Download .zip": the same result as `toolhub add`, as a folder to drop into the playable's root —
 * files at their playable paths, docs, the Claude rule, and a .toolhub.json lock so a later
 * `toolhub update` treats them as installed.
 */
import JSZip from "jszip";
import { supabase } from "./supabase";
import type { PlanEntry } from "./plan";

async function sha1(data: ArrayBuffer): Promise<string> {
    const hash = await crypto.subtle.digest("SHA-1", data);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchFile(path: string): Promise<ArrayBuffer> {
    const { data, error } = await supabase.storage.from("packages").download(path);
    if (error || !data) throw new Error(`download ${path}: ${error?.message ?? "empty"}`);
    return data.arrayBuffer();
}

function ruleFor(entry: PlanEntry): string {
    const m = entry.manifest;
    const mods = [...entry.modules].sort();
    const lines = [
        `# ${m.name} ${m.version} — installed by ToolHub`, "", m.summary, "",
        `- Modules: ${mods.length ? mods.join(", ") : "—"}`,
        `- Before integrating or changing it, read \`.toolhub/docs/${m.id}/${m.docs.integration ?? "INTEGRATION.md"}\`.`,
        "- Its files are tracked in `.toolhub.json`. A real fix to them is fine (`toolhub push` takes it back to the tool); anything game-specific goes into the project's own files.",
    ];
    if (m.next?.length) lines.push("", "## Integration steps", "", ...m.next.map((s) => `- ${s}`));
    return `${lines.join("\n")}\n`;
}

export async function buildZip(entries: Map<string, PlanEntry>, onProgress: (done: number, total: number) => void, chosen: Record<string, Record<string, string>> = {}): Promise<Blob> {
    const settingsOf: Record<string, Record<string, string>> = {};
    const zip = new JSZip();
    const lock = { toolhub: 1, tools: {} as Record<string, unknown>, files: {} as Record<string, unknown> };
    const jobs: { from: string; to: string; tool: string; tracked: boolean; scaffold?: boolean }[] = [];
    for (const { manifest: m, modules } of entries.values()) {
        const base = `${m.id}/${m.version}`;
        for (const name of ["", ...modules]) {
            const mod = m.modules[name];
            for (const p of mod.files) jobs.push({ from: `${base}/files/${p}`, to: p, tool: m.id, tracked: true });
            for (const p of mod.scaffold) jobs.push({ from: `${base}/scaffold/${p}`, to: p, tool: m.id, tracked: false, scaffold: true });
        }
        for (const doc of [m.docs.readme, m.docs.integration, m.docs.changelog, ...(m.docs.extra ?? [])]) {
            if (doc) jobs.push({ from: `${base}/docs/${doc}`, to: `.toolhub/docs/${m.id}/${doc}`, tool: m.id, tracked: false });
        }
        // Install settings (the key that opens a tool's editor…), filled into scaffold files like `toolhub add --set` does.
        const settings = { ...Object.fromEntries(Object.entries(m.settings ?? {}).map(([k, s]) => [k, s.default])), ...chosen[m.id] };
        settingsOf[m.id] = settings;
        lock.tools[m.id] = { version: m.version, modules: [...modules].sort(), ...(Object.keys(settings).length ? { settings } : {}) };
        zip.file(`.claude/rules/toolhub-${m.id}.md`, ruleFor({ manifest: m, modules }));
    }
    // Two tools may ship the same file (tools are self-contained); the first one listed owns it.
    const seen = new Set<string>();
    const queue = jobs.filter((j) => (seen.has(j.to) ? false : (seen.add(j.to), true)));
    let done = 0;
    await Promise.all(Array.from({ length: 6 }, async () => {
        for (let job = queue.shift(); job; job = queue.shift()) {
            const data = await fetchFile(job.from);
            const text = job.scaffold && Object.keys(settingsOf[job.tool] ?? {}).length ? new TextDecoder().decode(data) : null;
            if (text?.includes("{{toolhub:")) zip.file(job.to, text.replace(/\{\{toolhub:([\w-]+)\}\}/g, (all, k: string) => settingsOf[job.tool][k] ?? all));
            else zip.file(job.to, data);
            if (job.tracked) lock.files[job.to] = { tool: job.tool, hash: await sha1(data) };
            onProgress(++done, seen.size);
        }
    }));
    lock.files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
    zip.file(".toolhub.json", `${JSON.stringify(lock, null, 4)}\n`);
    const next = [...entries.values()].flatMap(({ manifest: m }) => (m.next ?? []).map((s) => `- [${m.id}] ${s}`));
    zip.file("TOOLHUB-INSTALL.md", [
        "# Installing from this archive", "",
        "Unpack into the playable's root. Files that already exist with other content: keep yours, compare by hand.",
        "If the playable already has a .toolhub.json, merge the `tools` and `files` entries instead of replacing it.", "",
        "## Next steps", "", ...next, "",
        "Claude Code picks up .claude/rules/toolhub-*.md by itself: ask it to integrate.", "",
        "Delete this file afterwards.",
    ].join("\n"));
    return zip.generateAsync({ type: "blob" });
}

export function saveBlob(blob: Blob, name: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
