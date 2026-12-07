import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadZip } from "../components/PackBar";
import { Icon } from "../components/ui";
import { fetchPack } from "../lib/data";
import { copy, toast } from "../lib/store";

/** /p/:id — a set someone picked and shared. */
export function PackPage() {
    const { id = "" } = useParams();
    const [specs, setSpecs] = useState<string[] | null | undefined>(undefined);
    const [busy, setBusy] = useState<string | null>(null);
    useEffect(() => { fetchPack(id).then(setSpecs); }, [id]);
    if (specs === undefined) return <div className="page empty">Loading…</div>;
    if (!specs) return <div className="page empty">No set “{id}”.</div>;
    const zip = async () => {
        try { await downloadZip(specs, `toolhub-${id}`, setBusy); } catch (e) { toast((e as Error).message); } finally { setBusy(null); }
    };
    return (
        <div className="page" style={{ maxWidth: 760 }}>
            <h2>A set of {specs.length} tools</h2>
            <div className="card" style={{ padding: 16, margin: "20px 0", display: "flex", flexDirection: "column", gap: 8 }}>
                {specs.map((s) => <Link key={s} to={`/t/${s.split(/[@=]/)[0]}`} className="mono" style={{ color: "var(--accent-soft)" }}>{s}</Link>)}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <div className="cmd"><span>toolhub add --pack {id}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(`toolhub add --pack ${id}`)}>{Icon.copy}</button></div>
                <button className="btn btn-primary" disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? "Download .zip"}</button>
            </div>
        </div>
    );
}
