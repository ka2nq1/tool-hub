import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar, Modal } from "../components/ui";
import { createRequest, fetchRequests, fetchTools, myVotes, setVote, type RequestRow, type RequestStatus } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { toastError } from "../lib/store";
import type { Tool } from "../lib/types";

export const REQUEST_STATUS: Record<RequestStatus, { label: string; cls: string; tip: string }> = {
    open: { label: "Open", cls: "badge badge-stable", tip: "Nobody has taken it yet — vote if you need it too, or take it." },
    taken: { label: "In progress", cls: "badge badge-experimental", tip: "Someone is building it." },
    done: { label: "Done", cls: "badge badge-verified", tip: "Published — the tool is linked." },
    rejected: { label: "Rejected", cls: "badge badge-deprecated", tip: "Closed without a tool (duplicate, out of scope…)." },
};

export function VoteButton({ row, voted, onChange }: { row: RequestRow; voted: boolean; onChange: (voted: boolean) => void }) {
    return (
        <button className={`btn${voted ? " btn-primary" : ""}`} style={{ flexDirection: "column", height: 54, width: 54, gap: 0, flex: "none" }}
            data-tip={voted ? t("You need this — click to take your vote back") : t("Need this too? Vote — the most wanted gets built first")}
            onClick={async (e) => { e.preventDefault(); try { await setVote(row.id, !voted); onChange(!voted); } catch (err) { toastError(err); } }}>
            <span style={{ fontSize: 12 }}>▲</span><b>{row.votes_count}</b>
        </button>
    );
}

function words(text: string) { return text.toLowerCase().split(/[^a-zа-яіїєґ0-9]+/).filter((w) => w.length > 3); }

export function Requests() {
    const [rows, setRows] = useState<RequestRow[] | null>(null);
    const [votes, setVotes] = useState<Set<number>>(new Set());
    const [filter, setFilter] = useState<"active" | RequestStatus | "">("active");
    const [sort, setSort] = useState<"votes" | "new">("votes");
    const [creating, setCreating] = useState(false);
    const load = () => { fetchRequests().then(setRows); myVotes().then(setVotes); };
    useEffect(load, []);

    const shown = useMemo(() => (rows ?? [])
        .filter((r) => (filter === "active" ? r.status === "open" || r.status === "taken" : !filter || r.status === filter))
        .sort((a, b) => (sort === "votes" ? b.votes_count - a.votes_count : 0) || +new Date(b.created_at) - +new Date(a.created_at)), [rows, filter, sort]);

    return (
        <div className="page" style={{ maxWidth: 1000 }}>
            <div className="row" style={{ marginBottom: 6 }}>
                <h2 className="grow">{t("Requests")}</h2>
                <button className="btn btn-primary" onClick={() => setCreating(true)}>+ {t("Request a tool")}</button>
            </div>
            <div className="muted" style={{ marginBottom: 18 }}>{t("Tools people need and nobody has built yet. Vote for what you need; take one to build it — publishing the tool closes the request.")}</div>
            <div className="filters">
                <select className="select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                    <option value="active">{t("Open and in progress")}</option>
                    <option value="open">{t("Open")}</option><option value="taken">{t("In progress")}</option><option value="done">{t("Done")}</option><option value="rejected">{t("Rejected")}</option>
                    <option value="">{t("All")}</option>
                </select>
                <div className="grow" />
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                    <option value="votes">{t("Sort: Most wanted")}</option><option value="new">{t("Sort: New")}</option>
                </select>
            </div>
            {!rows && <div className="empty">{t("Loading…")}</div>}
            {rows && !shown.length && <div className="empty card">{t("No requests here. Missing a tool? Request it — others can vote and someone may take it.")}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {shown.map((r) => (
                    <Link key={r.id} to={`/requests/${r.id}`} className="card" style={{ padding: 14, display: "flex", gap: 14, alignItems: "center" }}>
                        <VoteButton row={r} voted={votes.has(r.id)} onChange={() => load()} />
                        <div className="grow" style={{ minWidth: 0 }}>
                            <div className="row" style={{ flexWrap: "wrap" }}>
                                <b style={{ fontSize: 15 }}>{r.title}</b>
                                <span className={REQUEST_STATUS[r.status].cls} data-tip={t(REQUEST_STATUS[r.status].tip)}>{t(REQUEST_STATUS[r.status].label)}</span>
                            </div>
                            <div className="caption" style={{ marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.body}</div>
                            <div className="row caption" style={{ marginTop: 6 }}>
                                <Avatar name={r.author?.name} url={r.author?.avatar_url} /> {r.author?.name} · {ago(r.created_at)} · 💬 {r.comments[0]?.count ?? 0}
                                {r.taker && <> · {t("taken by {name}", { name: r.taker.name ?? "" })}</>}
                                {r.tool_id && <> · → <span style={{ color: "var(--accent-soft)" }}>{r.tool_id}</span></>}
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
            {creating && <NewRequest rows={rows ?? []} onClose={() => setCreating(false)} />}
        </div>
    );
}

/** While the request is typed, the tools and requests that already cover it show up — before a duplicate exists. */
function NewRequest({ rows, onClose }: { rows: RequestRow[]; onClose: () => void }) {
    const [title, setTitle] = useState("");
    const [body, setBody] = useState("");
    const [tools, setTools] = useState<Tool[]>([]);
    const navigate = useNavigate();
    useEffect(() => { fetchTools().then(setTools).catch(() => {}); }, []);
    const q = words(`${title} ${body}`);
    const score = (text: string) => { const w = new Set(words(text)); return q.filter((x) => [...w].some((y) => y.startsWith(x) || x.startsWith(y))).length; };
    const similarTools = q.length ? tools.map((t) => ({ t, s: score(`${t.name} ${t.summary} ${t.tags.join(" ")}`) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3) : [];
    const similarRequests = q.length ? rows.map((r) => ({ r, s: score(`${r.title} ${r.body}`) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 3) : [];
    const create = async () => {
        try { const id = await createRequest(title.trim(), body.trim()); onClose(); navigate(`/requests/${id}`); } catch (e) { toastError(e); }
    };
    return (
        <Modal onClose={onClose}>
            <h3>{t("Request a tool")}</h3>
            <input className="input" autoFocus placeholder={t("What do you need? e.g. “Coin burst VFX for rewards”")} value={title} onChange={(e) => setTitle(e.target.value)} />
            <textarea className="textarea" placeholder={t("What should it do, in which playables, what it must work with…")} value={body} onChange={(e) => setBody(e.target.value)} />
            {(similarTools.length > 0 || similarRequests.length > 0) && (
                <div className="card" style={{ padding: 12, background: "var(--surface-alt)", display: "flex", flexDirection: "column", gap: 6 }}>
                    <b style={{ fontSize: 13 }}>{t("Maybe it already exists:")}</b>
                    {similarTools.map(({ t: tool }) => <Link key={tool.id} to={`/t/${tool.id}`} onClick={onClose} className="caption" style={{ color: "var(--accent-soft)" }}>{t("tool")} · {tool.name} — {tool.summary}</Link>)}
                    {similarRequests.map(({ r }) => <Link key={r.id} to={`/requests/${r.id}`} onClick={onClose} className="caption" style={{ color: "var(--accent-soft)" }}>{t("request")} · {r.title} ({t("{n} votes", { n: r.votes_count })}) — {t("vote there instead")}</Link>)}
                </div>
            )}
            <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-ghost" onClick={onClose}>{t("Cancel")}</button>
                <button className="btn btn-primary" disabled={title.trim().length < 4} onClick={create}>{t("Create request")}</button>
            </div>
        </Modal>
    );
}
