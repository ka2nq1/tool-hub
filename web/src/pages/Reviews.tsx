import { useEffect, useState } from "react";
import { Avatar, Stars } from "../components/ui";
import { fetchReviews, replyToReview, saveReview } from "../lib/data";
import { ago } from "../lib/format";
import { toast } from "../lib/store";
import type { Profile, Review, Tool } from "../lib/types";

export function Reviews({ tool, me, versions, canReply, onChange }: { tool: Tool; me: Profile; versions: string[]; canReply: boolean; onChange: () => void }) {
    const [list, setList] = useState<Review[] | null>(null);
    const load = () => fetchReviews(tool.id).then(setList);
    useEffect(() => { load(); }, [tool.id]);
    if (!list) return <div className="empty">Loading…</div>;

    const counts = [5, 4, 3, 2, 1].map((s) => list.filter((r) => r.rating === s).length);
    const mine = list.find((r) => r.user_id === me.id && r.version === versions[0]) ?? list.find((r) => r.user_id === me.id);
    const changed = () => { load(); onChange(); };

    return (
        <div className="reviews">
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <div className="card" style={{ padding: 20, display: "flex", gap: 24, alignItems: "center" }}>
                    <div>
                        <div><span style={{ fontSize: 36, fontWeight: 700 }}>{tool.rating_avg ? Number(tool.rating_avg).toFixed(1) : "—"}</span> <span className="muted">/ 5</span></div>
                        <Stars value={Number(tool.rating_avg ?? 0)} />
                        <div className="caption">{list.length} reviews</div>
                    </div>
                    <div className="bars grow">
                        {counts.map((c, i) => (
                            <div key={i} style={{ display: "contents" }}>
                                <span>{5 - i} <span className="stars">★</span></span>
                                <div className="bar"><i style={{ width: `${list.length ? (c / list.length) * 100 : 0}%` }} /></div>
                                <span className="caption">{list.length ? Math.round((c / list.length) * 100) : 0}%</span>
                            </div>
                        ))}
                    </div>
                </div>
                <ReviewForm tool={tool} versions={versions} existing={mine} onSaved={changed} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {!list.length && <div className="empty card">No reviews yet. A review — even two lines — tells the author what works and others whether to use it.</div>}
                {list.map((r) => <ReviewItem key={r.id} review={r} canReply={canReply} onChange={changed} />)}
            </div>
        </div>
    );
}

function ReviewForm({ tool, versions, existing, onSaved }: { tool: Tool; versions: string[]; existing?: Review; onSaved: () => void }) {
    const [rating, setRating] = useState(existing?.rating ?? 0);
    const [body, setBody] = useState(existing?.body ?? "");
    const [version, setVersion] = useState(existing?.version ?? versions[0] ?? "");
    useEffect(() => { setRating(existing?.rating ?? 0); setBody(existing?.body ?? ""); setVersion(existing?.version ?? versions[0] ?? ""); }, [existing?.id, versions[0]]);
    if (!versions.length) return null;
    const save = async () => {
        try { await saveReview(tool.id, version, rating, body.trim(), existing?.id); toast(existing ? "Review updated" : "Thanks for the review"); onSaved(); }
        catch (e) { toast((e as Error).message); }
    };
    return (
        <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <b>{existing ? "Your review" : "Write a review"}</b>
            <div className="row">
                {[1, 2, 3, 4, 5].map((s) => (
                    <button key={s} className="btn btn-ghost btn-sm" style={{ fontSize: 20, padding: "0 2px", color: s <= rating ? "#fbbf24" : "#3a4256" }} onClick={() => setRating(s)}>★</button>
                ))}
                <div className="grow" />
                <select className="select" value={version} onChange={(e) => setVersion(e.target.value)} data-tip="The version you used — so a fixed problem does not count against a newer one.">
                    {versions.map((v) => <option key={v} value={v}>on v{v}</option>)}
                </select>
            </div>
            <textarea className="textarea" placeholder="What did you use it for? What worked, what got in the way?" value={body} onChange={(e) => setBody(e.target.value)} />
            <button className="btn btn-primary" disabled={!rating} onClick={save}>{existing ? "Update" : "Post review"}</button>
        </div>
    );
}

function ReviewItem({ review: r, canReply, onChange }: { review: Review; canReply: boolean; onChange: () => void }) {
    const [replying, setReplying] = useState(false);
    const [text, setText] = useState(r.author_reply ?? "");
    const send = async () => {
        try { await replyToReview(r.id, text); setReplying(false); onChange(); } catch (e) { toast((e as Error).message); }
    };
    return (
        <div className="card review">
            <Avatar name={r.user?.name} url={r.user?.avatar_url} size="lg" />
            <div className="grow">
                <div className="row">
                    <b>{r.user?.name}</b><span className="chip chip-accent" style={{ height: 22 }}>on v{r.version}</span>
                    <span className="caption">{ago(r.created_at)}</span><div className="grow" /><Stars value={r.rating} />
                </div>
                {r.body && <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{r.body}</div>}
                {r.author_reply && !replying && (
                    <div className="reply"><b style={{ fontSize: 13 }}>Maintainer</b> <span className="caption">{r.replied_at ? ago(r.replied_at) : ""}</span><div style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{r.author_reply}</div></div>
                )}
                {canReply && !replying && <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setReplying(true)}>{r.author_reply ? "Edit reply" : "Reply"}</button>}
                {replying && (
                    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                        <textarea className="textarea" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
                        <div className="row"><button className="btn btn-primary btn-sm" onClick={send}>Save reply</button><button className="btn btn-ghost btn-sm" onClick={() => setReplying(false)}>Cancel</button></div>
                    </div>
                )}
            </div>
        </div>
    );
}
