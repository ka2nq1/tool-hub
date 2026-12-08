import { useEffect, useState } from "react";
import { Avatar } from "../components/ui";
import { fetchReviews, replyToReview, saveReview } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { toast, toastError } from "../lib/store";
import type { Profile, Review, Tool } from "../lib/types";

export function Reviews({ tool, me, versions, canReply, onChange }: { tool: Tool; me: Profile; versions: string[]; canReply: boolean; onChange: () => void }) {
    const [list, setList] = useState<Review[] | null>(null);
    const load = () => fetchReviews(tool.id).then(setList);
    useEffect(() => { load(); }, [tool.id]);
    if (!list) return <div className="empty">{t("Loading…")}</div>;

    const mine = list.find((r) => r.user_id === me.id && r.version === versions[0]) ?? list.find((r) => r.user_id === me.id);
    const changed = () => { load(); onChange(); };

    return (
        <div className="reviews">
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <ReviewForm tool={tool} versions={versions} existing={mine} onSaved={changed} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {!list.length && <div className="empty card">{t("No reviews yet. A review — even two lines — tells the author what works and others whether to use it.")}</div>}
                {list.map((r) => <ReviewItem key={r.id} review={r} canReply={canReply} onChange={changed} />)}
            </div>
        </div>
    );
}

function ReviewForm({ tool, versions, existing, onSaved }: { tool: Tool; versions: string[]; existing?: Review; onSaved: () => void }) {
    const [body, setBody] = useState(existing?.body ?? "");
    const [version, setVersion] = useState(existing?.version ?? versions[0] ?? "");
    useEffect(() => { setBody(existing?.body ?? ""); setVersion(existing?.version ?? versions[0] ?? ""); }, [existing?.id, versions[0]]);
    if (!versions.length) return null;
    const save = async () => {
        try { await saveReview(tool.id, version, body.trim(), existing?.id); toast(existing ? t("Review updated") : t("Thanks for the review"), "ok"); onSaved(); }
        catch (e) { toastError(e); }
    };
    return (
        <div className="card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <b>{existing ? t("Your review") : t("Write a review")}</b>
            <div className="row">
                <select className="select" value={version} onChange={(e) => setVersion(e.target.value)} data-tip={t("The version you used — so a fixed problem does not count against a newer one.")}>
                    {versions.map((v) => <option key={v} value={v}>{t("on v{v}", { v })}</option>)}
                </select>
            </div>
            <textarea className="textarea" placeholder={t("What did you use it for? What worked, what got in the way?")} value={body} onChange={(e) => setBody(e.target.value)} />
            <button className="btn btn-primary" disabled={!body.trim()} onClick={save}>{existing ? t("Update") : t("Post review")}</button>
        </div>
    );
}

function ReviewItem({ review: r, canReply, onChange }: { review: Review; canReply: boolean; onChange: () => void }) {
    const [replying, setReplying] = useState(false);
    const [text, setText] = useState(r.author_reply ?? "");
    const send = async () => {
        try { await replyToReview(r.id, text); setReplying(false); onChange(); } catch (e) { toastError(e); }
    };
    return (
        <div className="card review">
            <Avatar name={r.user?.name} url={r.user?.avatar_url} size="lg" />
            <div className="grow">
                <div className="row">
                    <b>{r.user?.name}</b><span className="chip chip-accent" style={{ height: 22 }}>{t("on v{v}", { v: r.version })}</span>
                    <span className="caption">{ago(r.created_at)}</span>
                </div>
                {r.body && <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{r.body}</div>}
                {r.author_reply && !replying && (
                    <div className="reply"><b style={{ fontSize: 13 }}>{t("Maintainer")}</b> <span className="caption">{r.replied_at ? ago(r.replied_at) : ""}</span><div style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{r.author_reply}</div></div>
                )}
                {canReply && !replying && <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setReplying(true)}>{r.author_reply ? t("Edit reply") : t("Reply")}</button>}
                {replying && (
                    <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
                        <textarea className="textarea" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
                        <div className="row"><button className="btn btn-primary btn-sm" onClick={send}>{t("Save reply")}</button><button className="btn btn-ghost btn-sm" onClick={() => setReplying(false)}>{t("Cancel")}</button></div>
                    </div>
                )}
            </div>
        </div>
    );
}
