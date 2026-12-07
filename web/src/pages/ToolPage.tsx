import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { downloadZip } from "../components/PackBar";
import { Avatar, Icon, KindChip, Markdown, SizeChip, Stars, StatusBadge } from "../components/ui";
import { addMaintainer, canPublish, fetchInstalls, fetchMaintainers, fetchTool, fetchVersions, myLikes, removeMaintainer, setLike, updateTool } from "../lib/data";
import { ago } from "../lib/format";
import { specFor } from "../lib/plan";
import { copy, toast, togglePick, usePack } from "../lib/store";
import { previewUrl } from "../lib/supabase";
import type { Profile, Status, Tool, ToolVersion } from "../lib/types";
import { Reviews } from "./Reviews";

type Tab = "overview" | "integration" | "reviews" | "versions" | "used";

export function ToolPage({ me }: { me: Profile }) {
    const { id = "" } = useParams();
    const [tool, setTool] = useState<Tool | null | undefined>(undefined);
    const [versions, setVersions] = useState<ToolVersion[]>([]);
    const [version, setVersion] = useState<string>("");
    const [tab, setTab] = useState<Tab>("overview");
    const [liked, setLiked] = useState(false);
    const [editor, setEditor] = useState(false);

    const reload = () => fetchTool(id).then(setTool);
    useEffect(() => {
        setTool(undefined);
        reload();
        fetchVersions(id).then((v) => { setVersions(v); setVersion(v[0]?.version ?? ""); });
        myLikes().then((s) => setLiked(s.has(id)));
        canPublish(id).then(setEditor).catch(() => setEditor(false));
    }, [id]);

    const current = versions.find((v) => v.version === version);
    if (tool === undefined) return <div className="page empty">Loading…</div>;
    if (tool === null) return <div className="page empty">No tool “{id}”. <Link to="/" style={{ color: "var(--accent-soft)" }}>Back to the catalog</Link></div>;

    const like = async () => {
        await setLike(tool.id, !liked);
        setLiked(!liked);
        reload();
    };

    return (
        <div className="page">
            <div className="crumbs"><Link to="/">Catalog</Link><span>/</span><span style={{ color: "var(--text)" }}>{tool.name}</span></div>
            <div className="hero">
                <Demo tool={tool} version={current} />
                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div className="row" style={{ flexWrap: "wrap" }}><h1>{tool.name}</h1><StatusBadge status={tool.status} verified={tool.verified} /></div>
                    <div className="muted" style={{ fontSize: 15, lineHeight: "22px" }}>{tool.summary}</div>
                    <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                        <KindChip kind={tool.kind} />
                        {tool.tags.map((t) => <Link key={t} to={`/?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>)}
                        <SizeChip kb={current?.size_kb} />
                    </div>
                    <div className="row" style={{ gap: 16, flexWrap: "wrap" }}>
                        <span className="row" style={{ gap: 6 }}><Stars value={Number(tool.rating_avg ?? 0)} /> <b>{tool.rating_avg ? Number(tool.rating_avg).toFixed(1) : "—"}</b> <span className="muted">({tool.reviews_count})</span></span>
                        <button className={`btn btn-sm${liked ? " btn-primary" : ""}`} onClick={like} data-tip={liked ? "You like it" : "Like — tells others it is worth a look"}>{Icon.thumb} {tool.likes_count}</button>
                        <span className="muted" data-tip="Installs and updates reported by the CLI">↓ {tool.downloads_count}</span>
                        <span className="muted">Updated {ago(tool.updated_at)}</span>
                    </div>
                    <div className="row caption">
                        <Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} /> <span>by {tool.owner?.name}</span>
                    </div>
                    {(editor || me.role === "admin") && <OwnerControls tool={tool} me={me} onChange={reload} />}
                </div>
                <Install tool={tool} versions={versions} version={version} setVersion={setVersion} current={current} />
            </div>

            <div className="tabs">
                {([["overview", "Overview"], ["integration", "Integration (Claude Code)"], ["reviews", `Reviews (${tool.reviews_count})`], ["versions", "Versions & Changelog"], ["used", "Used in"]] as [Tab, string][]).map(([key, label]) => (
                    <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
                ))}
            </div>
            {tab === "overview" && <Markdown text={current?.readme} empty="No README in this version." />}
            {tab === "integration" && (
                <>
                    <div className="caption" style={{ marginBottom: 12, maxWidth: 900 }}>After install this guide is in the playable at <span className="mono">.toolhub/docs/{tool.id}/</span>, and Claude Code is pointed at it by <span className="mono">.claude/rules/toolhub-{tool.id}.md</span> — ask it to integrate.</div>
                    <Markdown text={current?.integration} empty="No integration guide in this version." />
                </>
            )}
            {tab === "reviews" && <Reviews tool={tool} me={me} versions={versions.map((v) => v.version)} canReply={editor} onChange={reload} />}
            {tab === "versions" && <Versions versions={versions} />}
            {tab === "used" && <UsedIn id={tool.id} />}
        </div>
    );
}

function Demo({ tool, version }: { tool: Tool; version?: ToolVersion }) {
    const cover = version?.preview.find((p) => p.startsWith("cover."));
    const loop = version?.preview.find((p) => p.startsWith("loop."));
    if (version?.demo_url) {
        return (
            <div className="card demo">
                <span className="badge badge-deprecated live"><span className="dot" /> Live demo</span>
                {/* Another origin + sandbox: a colleague's demo code cannot reach the catalog's session. */}
                <iframe src={version.demo_url} sandbox="allow-scripts allow-pointer-lock" allow="fullscreen" title={`${tool.name} demo`} />
            </div>
        );
    }
    return (
        <div className="card demo preview" style={{ aspectRatio: "16 / 10" }}>
            {loop ? <video src={previewUrl(tool.id, version!.version, loop)} autoPlay muted loop playsInline />
                : cover ? <img src={previewUrl(tool.id, version!.version, cover)} alt="" />
                    : <div className="placeholder">no demo or preview yet</div>}
        </div>
    );
}

function Install({ tool, versions, version, setVersion, current }: { tool: Tool; versions: ToolVersion[]; version: string; setVersion: (v: string) => void; current?: ToolVersion }) {
    const m = current?.manifest;
    const named = useMemo(() => (m ? Object.keys(m.modules).filter((n) => n && !m.modules[n].auto?.length) : []), [m]);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [busy, setBusy] = useState<string | null>(null);
    const pack = usePack();
    useEffect(() => { if (m) setSelected(new Set(named.filter((n) => m.modules[n].default))); }, [m, named]);
    if (!m) return <div className="card install"><b>Install</b><div className="muted">No published version yet.</div></div>;

    const latest = version === versions[0]?.version;
    const base = specFor(m, selected);
    const spec = latest ? base : base.replace(m.id, `${m.id}@${version}`);
    const command = `toolhub add ${spec}`;
    const groups: Record<string, string[]> = {};
    for (const n of named) (groups[m.modules[n].group || "Modules"] ??= []).push(n);
    const toggle = (n: string) => { const s = new Set(selected); s.has(n) ? s.delete(n) : s.add(n); setSelected(s); };
    const zip = async () => {
        try { await downloadZip([spec], `${m.id}-${version}`, setBusy); } catch (e) { toast((e as Error).message); } finally { setBusy(null); }
    };

    return (
        <div className="card install">
            <b>Install</b>
            <div className="cmd"><span>{command}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(command)} data-tip="Copy — run it in the playable's root">{Icon.copy}</button></div>
            <button className="btn btn-primary" disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? "Download .zip"}</button>
            <button className="btn" onClick={() => togglePick(m.id, spec)}>{pack[m.id] === spec ? "✓ In the set" : "Add to a set"}</button>
            {named.length > 0 && (
                <div>
                    <div className="row" style={{ marginBottom: 6 }}>
                        <b className="grow" data-tip="Take only the parts you need. Parts they depend on come along by themselves.">Parts</b>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set(named))}>All</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>None</button>
                    </div>
                    <div className="modules">
                        {Object.entries(groups).map(([g, list]) => (
                            <div key={g}>
                                <h4>{g}</h4>
                                {list.map((n) => (
                                    <label key={n}>
                                        <input type="checkbox" checked={selected.has(n)} onChange={() => toggle(n)} />
                                        <span><span className="mono" style={{ fontSize: 12 }}>{n}</span><br /><span className="caption">{m.modules[n].summary}</span></span>
                                    </label>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            )}
            <div className="row">
                <span className="grow">Version</span>
                <select className="select" value={version} onChange={(e) => setVersion(e.target.value)}>
                    {versions.map((v, i) => <option key={v.version} value={v.version}>v{v.version}{i === 0 ? " (latest)" : ""}</option>)}
                </select>
            </div>
            {(m.compat || m.requires?.length) && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <b>Compatibility</b>
                    {Object.entries(m.compat ?? {}).map(([k, v]) => <span key={k} className="row caption" style={{ color: "var(--text)" }}><span style={{ color: "var(--success)" }}>{Icon.check}</span>{k} {v}</span>)}
                    {m.requires?.map((r) => <span key={r} className="caption">needs <Link to={`/t/${r.split(/[@=]/)[0]}`} style={{ color: "var(--accent-soft)" }}>{r}</Link> (installed with it)</span>)}
                    {m.suggests?.length ? <span className="caption">goes well with {m.suggests.join(", ")}</span> : null}
                </div>
            )}
            <Maintainers tool={tool} />
        </div>
    );
}

function Maintainers({ tool }: { tool: Tool }) {
    const [list, setList] = useState<Awaited<ReturnType<typeof fetchMaintainers>>>([]);
    const [email, setEmail] = useState("");
    const [owner, setOwner] = useState(false);
    useEffect(() => {
        fetchMaintainers(tool.id).then(setList);
        import("../lib/supabase").then(({ supabase }) => supabase.auth.getUser()).then(({ data }) => setOwner(data.user?.id === tool.owner_id));
    }, [tool.id, tool.owner_id]);
    const add = async () => {
        try { await addMaintainer(tool.id, email); setEmail(""); setList(await fetchMaintainers(tool.id)); toast("Maintainer added"); } catch (e) { toast((e as Error).message); }
    };
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <b data-tip="Who can publish new versions: the owner and the maintainers the owner adds.">Maintainers</b>
            <span className="row caption" style={{ color: "var(--text)" }}><Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} />{tool.owner?.name} <span className="muted">owner</span></span>
            {list.map((m) => (
                <span key={m.user_id} className="row caption" style={{ color: "var(--text)" }}>
                    <Avatar name={m.profile.name} url={m.profile.avatar_url} /><span className="grow">{m.profile.name}</span>
                    {owner && <button className="btn btn-ghost btn-sm" onClick={async () => { await removeMaintainer(tool.id, m.user_id); setList(await fetchMaintainers(tool.id)); }}>Remove</button>}
                </span>
            ))}
            {owner && (
                <div className="row">
                    <input className="input grow" placeholder="colleague@hitplay.games" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <button className="btn" disabled={!email.includes("@")} onClick={add}>Add</button>
                </div>
            )}
        </div>
    );
}

function OwnerControls({ tool, me, onChange }: { tool: Tool; me: Profile; onChange: () => void }) {
    const set = async (patch: Partial<Pick<Tool, "status" | "verified">>) => {
        try { await updateTool(tool.id, patch); onChange(); } catch (e) { toast((e as Error).message); }
    };
    return (
        <div className="row" style={{ padding: 10, border: "1px dashed var(--border)", borderRadius: 10, flexWrap: "wrap" }}>
            <span className="caption">You maintain this tool.</span>
            <select className="select" value={tool.status} onChange={(e) => set({ status: e.target.value as Status })} data-tip="Experimental → Stable once it has worked in a real playable. Deprecated hides it from the default catalog.">
                <option value="experimental">Experimental</option><option value="stable">Stable</option><option value="deprecated">Deprecated</option>
            </select>
            {me.role === "admin" && <button className="btn btn-sm" onClick={() => set({ verified: !tool.verified })}>{tool.verified ? "Remove verified" : "Mark verified"}</button>}
            <span className="caption">New version: <span className="mono">toolhub publish</span></span>
        </div>
    );
}

function Versions({ versions }: { versions: ToolVersion[] }) {
    const [open, setOpen] = useState(versions[0]?.version);
    return (
        <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: 20 }}>
            <div className="card" style={{ padding: 6 }}>
                {versions.map((v) => (
                    <button key={v.version} className={`btn btn-ghost${open === v.version ? " btn-sm" : " btn-sm"}`} style={{ width: "100%", justifyContent: "space-between", background: open === v.version ? "var(--surface-alt)" : undefined }} onClick={() => setOpen(v.version)}>
                        <span className="mono">v{v.version}</span><span className="caption">{ago(v.created_at)}</span>
                    </button>
                ))}
            </div>
            <Markdown text={versions.find((v) => v.version === open)?.changelog} empty="No changelog." />
        </div>
    );
}

function UsedIn({ id }: { id: string }) {
    const [rows, setRows] = useState<Awaited<ReturnType<typeof fetchInstalls>> | null>(null);
    useEffect(() => { fetchInstalls(id).then(setRows); }, [id]);
    if (!rows) return <div className="empty">Loading…</div>;
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.project)) latest.set(r.project, r);
    if (!latest.size) return <div className="empty">No installs reported yet. The CLI reports each <span className="mono">toolhub add</span> / <span className="mono">update</span> here.</div>;
    return (
        <table className="table" style={{ maxWidth: 900 }}>
            <thead><tr><th>Project</th><th>Version</th><th>By</th><th>When</th></tr></thead>
            <tbody>{[...latest.values()].map((r) => <tr key={r.project}><td>{r.project}</td><td className="mono">v{r.version}</td><td>{r.user?.name}</td><td className="muted">{ago(r.created_at)}</td></tr>)}</tbody>
        </table>
    );
}
