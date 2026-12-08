import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadZip } from "../components/PackBar";
import { Icon } from "../components/ui";
import { fetchPack } from "../lib/data";
import { t } from "../lib/i18n";
import { installPrompt } from "../lib/prompt";
import { copy, toastError } from "../lib/store";

/** /p/:id — a set someone picked and shared. */
export function PackPage() {
    const { id = "" } = useParams();
    const [specs, setSpecs] = useState<string[] | null | undefined>(undefined);
    const [busy, setBusy] = useState<string | null>(null);
    useEffect(() => { fetchPack(id).then(setSpecs); }, [id]);
    if (specs === undefined) return <div className="page empty">{t("Loading…")}</div>;
    if (!specs) return <div className="page empty">{t("No set “{id}”.", { id })}</div>;
    const zip = async () => {
        try { await downloadZip(specs, `toolhub-${id}`, setBusy); } catch (e) { toastError(e); } finally { setBusy(null); }
    };
    return (
        <div className="page" style={{ maxWidth: 760 }}>
            <h2>{t("A set of {n} tools", { n: specs.length })}</h2>
            <div className="card" style={{ padding: 16, margin: "20px 0", display: "flex", flexDirection: "column", gap: 8 }}>
                {specs.map((s) => <Link key={s} to={`/t/${s.split(/[@=]/)[0]}`} className="mono" style={{ color: "var(--accent-soft)" }}>{s}</Link>)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="caption">{t("Prompt for Claude Code — paste it into Claude Code in the playable: it installs, integrates, adapts and checks everything")}</div>
                <div className="cmd prompt"><span>{installPrompt(specs)}</span></div>
                <button className="btn btn-primary" onClick={() => copy(installPrompt(specs))}>{Icon.copy} {t("Copy prompt")}</button>
                <div className="caption">{t("Or by hand")}</div>
                <div className="cmd"><span>toolhub add --pack {id}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(`toolhub add --pack ${id}`)}>{Icon.copy}</button></div>
                <button className="btn" disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? t("Download .zip")}</button>
            </div>
        </div>
    );
}
