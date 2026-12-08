import { useState } from "react";
import { createPack } from "../lib/data";
import { t } from "../lib/i18n";
import { plan } from "../lib/plan";
import { installPrompt } from "../lib/prompt";
import { copy, packStore, toast, toastError, usePack } from "../lib/store";
import { supabase } from "../lib/supabase";
import type { Manifest } from "../lib/types";
import { buildZip, saveBlob } from "../lib/zip";
import { Icon, Modal } from "./ui";

export async function loadManifest(id: string, version: string | null): Promise<Manifest> {
    const v = version ?? ((await supabase.from("tools").select("latest_version").eq("id", id).single()).data?.latest_version as string | undefined);
    if (!v) throw new Error(t("{id} has no published version", { id }));
    const { data, error } = await supabase.from("tool_versions").select("manifest").eq("tool_id", id).eq("version", v).single();
    if (error) throw new Error(error.message);
    return data.manifest as Manifest;
}

export async function downloadZip(specs: string[], name: string, progress: (text: string) => void, settings: Record<string, Record<string, string>> = {}) {
    progress(t("Resolving dependencies…"));
    const entries = await plan(specs, loadManifest);
    const blob = await buildZip(entries, (done, total) => progress(t("Downloading {done}/{total}", { done, total })), settings);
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
    const prompt = installPrompt(specs);

    const share = async () => {
        try {
            const id = await createPack(specs);
            setLink(id);
            copy(`${location.origin}/p/${id}`);
        } catch (e) { toastError(e); }
    };
    const zip = async () => {
        try {
            const ids = await downloadZip(specs, "toolhub-set", setBusy);
            toast(t("ZIP with {n} tools: {list}", { n: ids.length, list: ids.join(", ") }), "ok");
        } catch (e) { toastError(e); } finally { setBusy(null); }
    };

    return (
        <>
            <div className="packbar">
                <b>{t("{n} selected", { n: specs.length })}</b>
                <span className="mono caption" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{specs.join("  ")}</span>
                <button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>{t("Get the set")}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => packStore.set({})}>{t("Clear")}</button>
            </div>
            {open && (
                <Modal onClose={() => { setOpen(false); setLink(null); }}>
                    <h3>{t("Get {n} tools", { n: specs.length })}</h3>
                    <div className="caption">{t("Every tool is self-contained: a set is just several tools at once.")}</div>
                    <b>{t("Prompt for Claude Code — paste it into Claude Code in the playable: it installs, integrates, adapts and checks everything")}</b>
                    <div className="cmd prompt"><span>{prompt}</span></div>
                    <button className="btn btn-primary" onClick={() => copy(prompt)}>{Icon.copy} {t("Copy prompt")}</button>
                    <b>{t("Command — run in the playable's root")}</b>
                    <div className="cmd"><span>{command}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(command)}>{Icon.copy}</button></div>
                    <b>{t("Short link — share the set with someone")}</b>
                    {link
                        ? <div className="cmd"><span>toolhub add --pack {link}<br />{location.origin}/p/{link}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(`toolhub add --pack ${link}`)}>{Icon.copy}</button></div>
                        : <button className="btn" onClick={share}>{t("Create link")}</button>}
                    <b>{t("ZIP — a folder for the playable's root")}</b>
                    <button className="btn" disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? t("Download .zip")}</button>
                </Modal>
            )}
        </>
    );
}
