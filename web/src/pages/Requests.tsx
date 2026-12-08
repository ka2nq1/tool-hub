import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Avatar, Modal } from "../components/ui";
import { createRequest, fetchRequests, fetchTools, myVotes, setVote, type RequestRow, type RequestStatus } from "../lib/data";
import { ago } from "../lib/format";
import { toast } from "../lib/store";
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
            data-tip={voted ? "You need this — click to take your vote back" : "Need this too? Vote — the most wanted gets built first"}
            onClick={async (e) => { e.preventDefault(); try { await setVote(row.id, !voted); onChange(!voted); } catch (err) { toast((err as Error).message); } }}>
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
                <h2 className="grow">Requests</h2>
                <button className="btn btn-primary" onClick={() => setCreating(true)}>+ Request a tool</button>
            </div>
            <div className="muted" style={{ marginBottom: 18 }}>Tools people need and nobody has built yet. Vote for what you need; take one to build it — publishing the tool closes the request.</div>
            <div className="filters">
                <select className="select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                    <option value="active">Open and in progress</option>
                    <option value="open">Open</option><option value="taken">In progress</option><option value="done">Done</option><option value="rejected">Rejected</option>
                    <option value="">All</option>
                </select>
                <div className="grow" />
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
                    <option value="votes">Sort: Most wanted</option><option value="new">Sort: New</option>
                </select>
            </div>
            {!rows && <div className="empty">Loading…</div>}
            {rows && !shown.length && <div className="empty card">No requests here. Missing a tool? Request it — others can vote and someone may take it.</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {shown.map((r) => (
                    <Link key={r.id} to={`/requests/${r.id}`} className="card" style={{ padding: 14, display: "flex", gap: 14, alignItems: "center" }}>
                        <VoteButton row={r} voted={votes.has(r.id)} onChange={() => load()} />
                        <div className="grow" style={{ minWidth: 0 }}>
                            <div className="row" style={{ flexWrap: "wrap" }}>
                                <b style={{ fontSize: 15 }}>{r.title}</b>
                                <span className={REQUEST_STATUS[r.status].cls} data-tip={REQUEST_STATUS[r.status].tip}>{REQUEST_STATUS[r.status].label}</span>
                            </div>
                            <div className="caption" style={{ marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.body}</div>
                            <div className="row caption" style={{ marginTop: 6 }}>
                                <Avatar name={r.author?.name} url={r.author?.avatar_url} /> {r.author?.name} · {ago(r.created_at)} · 💬 {r.comments[0]?.count ?? 0}
                                {r.taker && <> · taken by {r.taker.name}</>}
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
        try { const id = await createRequest(title.trim(), body.trim()); onClose(); navigate(`/requests/${id}`); } catch (e) { toast((e as Error).message); }
    };
    return (
        <Modal onClose={onClose}>
            <h3>Request a tool</h3>
            <input className="input" autoFocus placeholder="What do you need? e.g. “Coin burst VFX for rewards”" value={title} onChange={(e) => setTitle(e.target.value)} />
            <textarea className="textarea" placeholder="What should it do, in which playables, what it must work with…" value={body} onChange={(e) => setBody(e.target.value)} />
            {(similarTools.length > 0 || similarRequests.length > 0) && (
                <div className="card" style={{ padding: 12, background: "var(--surface-alt)", display: "flex", flexDirection: "column", gap: 6 }}>
                    <b style={{ fontSize: 13 }}>Maybe it already exists:</b>
                    {similarTools.map(({ t }) => <Link key={t.id} to={`/t/${t.id}`} onClick={onClose} className="caption" style={{ color: "var(--accent-soft)" }}>tool · {t.name} — {t.summary}</Link>)}
                    {similarRequests.map(({ r }) => <Link key={r.id} to={`/requests/${r.id}`} onClick={onClose} className="caption" style={{ color: "var(--accent-soft)" }}>request · {r.title} ({r.votes_count} votes) — vote there instead</Link>)}
                </div>
            )}
            <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
                <button className="btn btn-primary" disabled={title.trim().length < 4} onClick={create}>Create request</button>
            </div>
        </Modal>
    );
}
