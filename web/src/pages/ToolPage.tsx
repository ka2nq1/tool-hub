import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { downloadZip } from "../components/PackBar";
import { Avatar, Icon, KindChip, Markdown, Modal, SizeChip, StatusBadge, usePreviewVideo } from "../components/ui";
import { addMaintainer, canPublish, deleteTool, fetchInstalls, fetchMaintainers, fetchTool, fetchVersions, myLikes, removeMaintainer, setLike, updateTool } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { specFor } from "../lib/plan";
import { installPrompt } from "../lib/prompt";
import { toolText, versionI18n } from "../lib/localize";
import { lang } from "../lib/i18n";
import { LocalizationBadge } from "../components/Localization";
import { KeyPicker } from "../components/KeyPicker";
import { copy, toast, toastError, togglePick, usePack } from "../lib/store";
import { previewUrl, supabase } from "../lib/supabase";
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
    if (tool === undefined) return <div className="page empty">{t("Loading…")}</div>;
    if (tool === null) return <div className="page empty">{t("No tool “{id}”.", { id })} <Link to="/" style={{ color: "var(--accent-soft)" }}>{t("Back to the catalog")}</Link></div>;

    const text = toolText(tool, current?.manifest);

    const like = async () => {
        try { await setLike(tool.id, !liked); setLiked(!liked); reload(); } catch (e) { toastError(e); }
    };

    return (
        <div className="page">
            <div className="crumbs"><Link to="/">{t("Catalog")}</Link><span>/</span><span style={{ color: "var(--text)" }}>{text.name}</span></div>
            <div className="tool-head">
                <div className="row" style={{ flexWrap: "wrap" }}><h1>{text.name}</h1><StatusBadge status={tool.status} verified={tool.verified} /><LocalizationBadge tool={tool} manifest={current?.manifest} /></div>
                <div className="muted" style={{ fontSize: 15, lineHeight: "22px", maxWidth: 900 }}>{text.summary}</div>
                <div className="row" style={{ gap: 14, flexWrap: "wrap" }}>
                    <KindChip kind={tool.kind} />
                    {tool.tags.map((t) => <Link key={t} to={`/?q=${encodeURIComponent(t)}`} className="chip">{t}</Link>)}
                    <SizeChip kb={current?.size_kb} />
                    <button className={`btn btn-sm${liked ? " btn-primary" : ""}`} onClick={like} data-tip={liked ? t("You like it") : t("Like — tells others it is worth a look")}>{Icon.thumb} {tool.likes_count}</button>
                    <span className="muted" data-tip={t("Installs and updates reported by the CLI")}>↓ {tool.downloads_count}</span>
                    <span className="muted">{t("Updated {when}", { when: ago(tool.updated_at) })}</span>
                    <span className="row caption"><Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} /> {t("by {name}", { name: tool.owner?.name ?? "" })}</span>
                </div>
                {(editor || me.role === "admin") && <OwnerControls tool={tool} me={me} editor={editor} onChange={reload} />}
            </div>
            <div className="hero">
                <div className="hero-main">
            <Demo tool={tool} version={current} />

            <div className="tabs">
                {([["overview", t("Overview")], ["integration", t("Integration (Claude Code)")], ["reviews", `${t("Reviews")} (${tool.reviews_count})`], ["versions", t("Versions & Changelog")], ["used", t("Used in")]] as [Tab, string][]).map(([key, label]) => (
                    <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
                ))}
            </div>
            {tab === "overview" && <Overview description={text.description} version={current} />}
            {tab === "integration" && (
                <>
                    <div className="caption" style={{ marginBottom: 12, maxWidth: 900 }}>{t("After install this guide is in the playable at {docs}, and Claude Code is pointed at it by {rule} — ask it to integrate.", { docs: `.toolhub/docs/${tool.id}/`, rule: `.claude/rules/toolhub-${tool.id}.md` })}</div>
                    <Markdown text={current?.integration} empty={t("No integration guide in this version.")} />
                </>
            )}
            {tab === "reviews" && <Reviews tool={tool} me={me} versions={versions.map((v) => v.version)} canReply={editor} onChange={reload} />}
            {tab === "versions" && <Versions versions={versions} />}
            {tab === "used" && <UsedIn id={tool.id} />}
                </div>
                <aside className="hero-side">
                    <Install tool={tool} versions={versions} version={version} setVersion={setVersion} current={current} />
                </aside>
            </div>
        </div>
    );
}

/** The short description in view; the README — every detail — folded until asked for. */
function Overview({ description, version }: { description: string | null; version?: ToolVersion }) {
    const translated = versionI18n(version?.manifest)?.readme;
    const readme = translated || version?.readme;
    return (
        <div className="overview">
            {description
                ? <Markdown text={description} empty="" />
                : <div className="muted">{t("No short description yet — the details are below.")}</div>}
            {readme
                ? (
                    <details className="more">
                        <summary>{t("Full description")}{lang() !== "en" && !translated ? <span className="caption"> · {t("in English")}</span> : null}</summary>
                        <Markdown text={readme} empty="" />
                    </details>
                )
                : <div className="caption" style={{ marginTop: 12 }}>{t("No README in this version.")}</div>}
        </div>
    );
}

/** The same preview as the catalog card (cover, loop on hover); the live demo opens in its own window. */
function Demo({ tool, version }: { tool: Tool; version?: ToolVersion }) {
    const preview = usePreviewVideo();
    const cover = version?.preview.find((p) => p.startsWith("cover."));
    const loop = version?.preview.find((p) => p.startsWith("loop."));
    return (
        <div className="card demo preview"
            onMouseEnter={preview.start} onMouseLeave={preview.stop}>
            {cover ? <img src={previewUrl(tool.id, version!.version, cover)} alt="" /> : <div className="placeholder">{loop ? t("hover to play") : t("no preview yet")}</div>}
            {loop && <video {...preview.videoProps} src={previewUrl(tool.id, version!.version, loop)} />}
            {version?.demo_url && (
                <div className="demo-open row">
                    {tool.id === "vfx-lab" && <Link className="btn" to="/lab" data-tip={t("Tune effects here, save presets, install an effect with its preset")}>{t("Online lab")}</Link>}
                    <a className="btn btn-primary" href={version.demo_url} target="_blank" rel="noreferrer" data-tip={t("The live demo, in its own window")}>▶ {t("Open demo")}</a>
                </div>
            )}
        </div>
    );
}

function Install({ tool, versions, version, setVersion, current }: { tool: Tool; versions: ToolVersion[]; version: string; setVersion: (v: string) => void; current?: ToolVersion }) {
    const m = current?.manifest;
    const named = useMemo(() => (m ? Object.keys(m.modules).filter((n) => n && !m.modules[n].auto?.length) : []), [m]);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [busy, setBusy] = useState<string | null>(null);
    const [settings, setSettings] = useState<Record<string, string>>({});
    const [full, setFull] = useState(false);
    const pack = usePack();
    useEffect(() => { if (m) setSelected(new Set(named.filter((n) => m.modules[n].default))); }, [m, named]);
    useEffect(() => { setSettings(Object.fromEntries(Object.entries(m?.settings ?? {}).map(([k, s]) => [k, s.default]))); }, [m]);
    if (!m) return <div className="card install"><b>{t("Install")}</b><div className="muted">{t("No published version yet.")}</div></div>;

    const latest = version === versions[0]?.version;
    const base = specFor(m, selected);
    const spec = latest ? base : base.replace(m.id, `${m.id}@${version}`);
    const sets = Object.entries(settings).filter(([k, v]) => m.settings?.[k] && v !== m.settings[k].default).map(([k, v]) => `${m.id}.${k}=${v}`);
    const command = `toolhub add ${spec}${sets.map((s) => ` --set ${s}`).join("")}`;
    const prompt = installPrompt([spec], sets);
    const groups: Record<string, string[]> = {};
    const tr = versionI18n(m);
    for (const n of named) { const g = m.modules[n].group; (groups[(g && tr?.groups?.[g]) || g || t("Modules")] ??= []).push(n); }
    const toggle = (n: string) => { const s = new Set(selected); s.has(n) ? s.delete(n) : s.add(n); setSelected(s); };
    const zip = async () => {
        try { await downloadZip([spec], `${m.id}-${version}`, setBusy, { [m.id]: settings }); } catch (e) { toastError(e); } finally { setBusy(null); }
    };

    return (
        <div className="card install">
            <b>{t("Install")}</b>
            {Object.entries(m.settings ?? {}).map(([name, s]) => (
                <div key={name} className="setting" style={s.type === "key" ? { flexDirection: "column", alignItems: "flex-start", gap: 8 } : undefined}>
                    <div className="grow caption" style={{ color: "var(--text)" }} data-tip={s.type === "key" ? t("Pick before installing; the playable keeps it in its own file and can change it later.") : undefined}>
                        {s.type === "key" && <b>{t("Hotkey")} — </b>}{tr?.settings?.[name] || s.label}
                    </div>
                    {s.type === "key"
                        ? <KeyPicker value={settings[name] ?? s.default} fallback={s.default} onChange={(v) => setSettings({ ...settings, [name]: v })} />
                        : <input className="input" style={{ width: 140 }} value={settings[name] ?? s.default} onChange={(e) => setSettings({ ...settings, [name]: e.target.value })} />}
                </div>
            ))}
            <div className="row">
                <span className="caption grow" data-tip={t("Prompt for Claude Code — paste it into Claude Code in the playable: it installs, integrates, adapts and checks everything")}>{t("Prompt for Claude Code")}</span>
                <button className="btn btn-ghost btn-sm" onClick={() => setFull(!full)}>{full ? t("Collapse") : t("Show all")}</button>
            </div>
            <div className={`cmd prompt${full ? " full" : ""}`} onClick={() => !full && setFull(true)}><span>{prompt}</span></div>
            <button className="btn btn-primary" onClick={() => copy(prompt)}>{Icon.copy} {t("Copy prompt")}</button>
            <button className="btn" onClick={() => togglePick(m.id, spec)}>{pack[m.id] === spec ? `✓ ${t("In the set")}` : t("Add to a set")}</button>
            <details className="by-hand">
                <summary className="caption">{t("Or by hand")}</summary>
                <div className="caption" style={{ margin: "8px 0 6px" }}>{t("Terminal command")}</div>
                <div className="cmd"><span>{command}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(command)} data-tip={t("Copy — run it in the playable's root")}>{Icon.copy}</button></div>
                <button className="btn" style={{ width: "100%", marginTop: 8 }} disabled={!!busy} onClick={zip}>{Icon.download} {busy ?? t("Download .zip")}</button>
            </details>
            {named.length > 0 && (
                <details className="fold">
                    <summary className="caption" data-tip={t("Take only the parts you need. Parts they depend on come along by themselves.")}>{t("Parts")} · {t("{n} of {total}", { n: String(named.filter((n) => selected.has(n)).length), total: String(named.length) })}</summary>
                    <div className="row" style={{ margin: "6px 0", justifyContent: "flex-end" }}>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set(named))}>{t("All")}</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Set())}>{t("None")}</button>
                    </div>
                    <div className="modules">
                        {Object.entries(groups).map(([g, list]) => (
                            <div key={g}>
                                <h4>{g}</h4>
                                {list.map((n) => (
                                    <label key={n}>
                                        <input type="checkbox" checked={selected.has(n)} onChange={() => toggle(n)} />
                                        <span><span className="mono" style={{ fontSize: 12 }}>{n}</span><br /><span className="caption">{tr?.modules?.[n] || m.modules[n].summary}</span></span>
                                    </label>
                                ))}
                            </div>
                        ))}
                    </div>
                </details>
            )}
            <div className="row">
                <span className="grow caption">{t("Version")}</span>
                <select className="select" value={version} onChange={(e) => setVersion(e.target.value)}>
                    {versions.map((v, i) => <option key={v.version} value={v.version}>v{v.version}{i === 0 ? ` (${t("latest")})` : ""}</option>)}
                </select>
            </div>
            {m.compat && (
                <div className="row caption" style={{ flexWrap: "wrap", gap: "4px 12px" }} data-tip={t("Compatibility")}>
                    {Object.entries(m.compat ?? {}).map(([k, v]) => <span key={k} className="row" style={{ gap: 4, color: "var(--text)" }}><span style={{ color: "var(--success)" }}>{Icon.check}</span>{k} {v}</span>)}
                    {m.suggests?.length ? <span>{t("goes well with {list}", { list: m.suggests.join(", ") })}</span> : null}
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
        supabase.auth.getUser().then(({ data }) => setOwner(data.user?.id === tool.owner_id));
    }, [tool.id, tool.owner_id]);
    const add = async () => {
        try { await addMaintainer(tool.id, email); setEmail(""); setList(await fetchMaintainers(tool.id)); toast(t("Maintainer added"), "ok"); } catch (e) { toastError(e); }
    };
    return (
        <details className="fold">
            <summary className="caption" data-tip={t("Who can publish new versions: the owner and the maintainers the owner adds.")}>{t("Maintainers")} · {list.length + 1}</summary>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
            <span className="row caption" style={{ color: "var(--text)" }}><Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} />{tool.owner?.name} <span className="muted">{t("owner")}</span></span>
            {list.map((m) => (
                <span key={m.user_id} className="row caption" style={{ color: "var(--text)" }}>
                    <Avatar name={m.profile.name} url={m.profile.avatar_url} /><span className="grow">{m.profile.name}</span>
                    {owner && <button className="btn btn-ghost btn-sm" onClick={async () => { try { await removeMaintainer(tool.id, m.user_id); setList(await fetchMaintainers(tool.id)); } catch (e) { toastError(e); } }}>{t("Remove")}</button>}
                </span>
            ))}
            {owner && (
                <div className="row">
                    <input className="input grow" placeholder="colleague@hitplay.games" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <button className="btn" disabled={!email.includes("@")} onClick={add}>{t("Add")}</button>
                </div>
            )}
            </div>
        </details>
    );
}

function OwnerControls({ tool, me, editor, onChange }: { tool: Tool; me: Profile; editor: boolean; onChange: () => void }) {
    const [deleting, setDeleting] = useState(false);
    const admin = me.role === "admin";
    const set = async (patch: Partial<Pick<Tool, "status" | "verified">>) => {
        try { await updateTool(tool.id, patch); onChange(); } catch (e) { toastError(e); }
    };
    return (
        <div className="row" style={{ padding: 10, border: "1px dashed var(--border)", borderRadius: 10, flexWrap: "wrap" }}>
            <span className="caption">{editor ? t("You maintain this tool.") : t("You are the admin.")}</span>
            <select className="select" value={tool.status} onChange={(e) => set({ status: e.target.value as Status })} data-tip={t("Experimental → Stable once it has worked in a real playable. Deprecated hides it from the default catalog.")}>
                <option value="experimental">{t("Experimental")}</option><option value="stable">{t("Stable")}</option><option value="deprecated">{t("Deprecated")}</option>
            </select>
            {admin && <button className="btn btn-sm" onClick={() => set({ verified: !tool.verified })}>{tool.verified ? t("Remove verified") : t("Mark verified")}</button>}
            <span className="caption">{t("New version:")} <span className="mono">toolhub publish</span></span>
            <div className="grow" />
            {(admin || tool.owner_id === me.id) && <button className="btn btn-sm btn-danger" onClick={() => setDeleting(true)}>{t("Delete tool")}</button>}
            {deleting && <DeleteTool tool={tool} onClose={() => setDeleting(false)} />}
        </div>
    );
}

/** Asks for the id typed out. Tools never depend on each other, so deleting one breaks no other. */
function DeleteTool({ tool, onClose }: { tool: Tool; onClose: () => void }) {
    const [typed, setTyped] = useState("");
    const [busy, setBusy] = useState(false);
    const navigate = useNavigate();
    const remove = async () => {
        setBusy(true);
        try {
            await deleteTool(tool.id);
            toast(t("“{name}” deleted", { name: tool.name }), "ok");
            navigate("/");
        } catch (e) { toastError(e); setBusy(false); }
    };
    return (
        <Modal onClose={onClose}>
            <h3>{t("Delete “{name}”?", { name: tool.name })}</h3>
            <div className="muted" style={{ fontSize: 13, lineHeight: "19px" }}>{t("All its versions, previews, demos, reviews, likes and install history are removed. Playables that already have it keep their files, but toolhub update will no longer find it. This cannot be undone.")}</div>
            <div className="caption">{t("Type {id} to confirm", { id: tool.id })}</div>
            <input className="input mono" autoFocus value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={tool.id} />
            <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-ghost" onClick={onClose}>{t("Cancel")}</button>
                <button className="btn btn-danger-solid" disabled={typed.trim() !== tool.id || busy} onClick={remove}>{busy ? t("Deleting…") : t("Delete forever")}</button>
            </div>
        </Modal>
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
            <Markdown text={versions.find((v) => v.version === open)?.changelog} empty={t("No changelog.")} />
        </div>
    );
}

function UsedIn({ id }: { id: string }) {
    const [rows, setRows] = useState<Awaited<ReturnType<typeof fetchInstalls>> | null>(null);
    useEffect(() => { fetchInstalls(id).then(setRows); }, [id]);
    if (!rows) return <div className="empty">{t("Loading…")}</div>;
    const latest = new Map<string, (typeof rows)[number]>();
    for (const r of rows) if (!latest.has(r.project)) latest.set(r.project, r);
    if (!latest.size) return <div className="empty">{t("No installs reported yet. The CLI reports each toolhub add / update here.")}</div>;
    return (
        <table className="table" style={{ maxWidth: 900 }}>
            <thead><tr><th>{t("Project")}</th><th>{t("Version")}</th><th>{t("By")}</th><th>{t("When")}</th></tr></thead>
            <tbody>{[...latest.values()].map((r) => <tr key={r.project}><td>{r.project}</td><td className="mono">v{r.version}</td><td>{r.user?.name}</td><td className="muted">{ago(r.created_at)}</td></tr>)}</tbody>
        </table>
    );
}
