import { useState } from "react";
import { createPack } from "../lib/data";
import { plan } from "../lib/plan";
import { copy, packStore, toast, usePack } from "../lib/store";
import { supabase } from "../lib/supabase";
import type { Manifest } from "../lib/types";
import { buildZip, saveBlob } from "../lib/zip";
import { Icon, Modal } from "./ui";

export async function loadManifest(id: string, version: string | null): Promise<Manifest> {
    const v = version ?? ((await supabase.from("tools").select("latest_version").eq("id", id).single()).data?.latest_version as string | undefined);
    if (!v) throw new Error(`${id} has no published version`);
    const { data, error } = await supabase.from("tool_versions").select("manifest").eq("tool_id", id).eq("version", v).single();
    if (error) throw new Error(error.message);
    return data.manifest as Manifest;
}

export async function downloadZip(specs: string[], name: string, progress: (text: string) => void) {
    progress("Resolving dependencies…");
    const entries = await plan(specs, loadManifest);
    const blob = await buildZip(entries, (done, total) => progress(`Downloading ${done}/${total}`));
    saveBlob(blob, `${name}.zip`);
    return [...entries.values()].map((e) => e.manifest.id);
}

/** The set picked on the catalog cards: one command, a short link, or a ZIP. */
export function PackBar() {
    const pack = usePack();
    const specs = Object.values(pack);
    const [open, setOpen] = useState(false);
    const [link, setLink] = useState<string | null>(null);
    const [busy, setBusy] = useState<string | null>(null);
    if (!specs.length) return null;
    const command = `toolhub add ${specs.join(" ")}`;

    const share = async () => {
        const id = await createPack(specs);
        setLink(id);
        copy(`${location.origin}/p/${id}`);
    };
    const zip = async () => {
        try {
            const ids = await downloadZip(specs, "toolhub-set", setBusy);
            toast(`ZIP with ${ids.length} tool(s): ${ids.join(", ")}`);
        } catch (e) { toast((e as Error).message); } finally { setBusy(null); }
    };

    return (
        <>
            <div className="packbar">
                <b>{specs.length} selected</b>
                <span className="mono caption" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{specs.join("  ")}</span>
                <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Get the set</button>
                <button className="btn btn-ghost btn-sm" onClick={() => packStore.set({})}>Clear</button>
            </div>
            {open && (
                <Modal onClose={() => { setOpen(false); setLink(null); }}>
                    <h3>Get {specs.length} tools</h3>
                    <div className="caption">Dependencies come along by themselves (the kit editor for VFX adapters, the path editor for the kit editor…).</div>
                    <b>Command — run in the playable's root</b>
                    <div className="cmd"><span>{command}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(command)}>{Icon.copy}</button></div>
                    <b>Short link — share the set with someone</b>
                    {link
                        ? <div className="cmd"><span>toolhub add --pack {link}<br />{location.origin}/p/{link}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(`toolhub add --pack ${link}`)}>{Icon.copy}</button></div>
                        : <button className="btn" onClick={share}>Create link</button>}
                    <b>Prompt for Claude Code</b>
                    <div className="cmd"><span>Install from ToolHub: {specs.join(", ")} (`{command}`), then integrate each by its .toolhub/docs/&lt;id&gt;/INTEGRATION.md.</span>
                        <button className="btn btn-ghost btn-sm" onClick={() => copy(`Install from ToolHub: ${specs.join(", ")} (\`${command}\`), then integrate each by its .toolhub/docs/<id>/INTEGRATION.md.`)}>{Icon.copy}</button></div>
                    <b>ZIP — a folder for the playable's root</b>
                    <button className="btn" disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? "Download .zip"}</button>
                </Modal>
            )}
        </>
    );
}
