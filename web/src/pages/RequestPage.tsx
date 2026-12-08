import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Avatar } from "../components/ui";
import { addComment, fetchComments, fetchRequest, fetchTools, myVotes, setRequestStatus, type RequestComment, type RequestRow } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { toastError } from "../lib/store";
import type { Profile, Tool } from "../lib/types";
import { REQUEST_STATUS, VoteButton } from "./Requests";

export function RequestPage({ me }: { me: Profile }) {
    const id = Number(useParams().id);
    const [row, setRow] = useState<RequestRow | null | undefined>(undefined);
    const [voted, setVoted] = useState(false);
    const [comments, setComments] = useState<RequestComment[]>([]);
    const [text, setText] = useState("");
    const [tools, setTools] = useState<Tool[]>([]);
    const [tool, setTool] = useState("");
    const load = () => {
        fetchRequest(id).then(setRow);
        fetchComments(id).then(setComments);
        myVotes().then((v) => setVoted(v.has(id)));
    };
    useEffect(() => { load(); fetchTools().then(setTools); }, [id]);
    if (row === undefined) return <div className="page empty">{t("Loading…")}</div>;
    if (row === null) return <div className="page empty">{t("No such request.")} <Link to="/requests" style={{ color: "var(--accent-soft)" }}>{t("All requests")}</Link></div>;

    const act = async (next: Parameters<typeof setRequestStatus>[1], t?: string) => {
        try { await setRequestStatus(id, next, t); load(); } catch (e) { toastError(e); }
    };
    const send = async () => { try { await addComment(id, text.trim()); setText(""); load(); } catch (e) { toastError(e); } };
    const isTaker = row.taken_by === me.id, isAuthor = row.author_id === me.id, admin = me.role === "admin";
    const st = REQUEST_STATUS[row.status];

    return (
        <div className="page" style={{ maxWidth: 900 }}>
            <div className="crumbs"><Link to="/requests">{t("Requests")}</Link><span>/</span><span style={{ color: "var(--text)" }}>#{row.id}</span></div>
            <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
                <VoteButton row={row} voted={voted} onChange={() => load()} />
                <div className="grow">
                    <div className="row" style={{ flexWrap: "wrap" }}><h2>{row.title}</h2><span className={st.cls} data-tip={t(st.tip)}>{t(st.label)}</span></div>
                    <div className="row caption" style={{ marginTop: 6 }}><Avatar name={row.author?.name} url={row.author?.avatar_url} /> {row.author?.name} · {ago(row.created_at)}{row.taker && <> · {t("taken by {name}", { name: row.taker.name ?? "" })}</>}</div>
                </div>
            </div>
            {row.body && <div className="card" style={{ padding: 16, marginTop: 18, whiteSpace: "pre-wrap" }}>{row.body}</div>}
            {row.tool_id && <div className="card" style={{ padding: 14, marginTop: 12 }}>{t("Built:")} <Link to={`/t/${row.tool_id}`} style={{ color: "var(--accent-soft)" }}>{row.tool_id}</Link></div>}

            <div className="row" style={{ marginTop: 16, flexWrap: "wrap" }}>
                {row.status === "open" && <button className="btn btn-primary" onClick={() => act("taken")} data-tip={t("You will build it — others see it is in progress.")}>{t("I'll build it")}</button>}
                {row.status === "taken" && (isTaker || admin) && <button className="btn" onClick={() => act("open")}>{t("Give it back")}</button>}
                {(row.status === "taken" || row.status === "open") && (isTaker || isAuthor || admin) && (
                    <>
                        <select className="select" value={tool} onChange={(e) => setTool(e.target.value)}>
                            <option value="">{t("Done with tool…")}</option>
                            {tools.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                        <button className="btn" disabled={!tool} onClick={() => act("done", tool)}>{t("Mark done")}</button>
                    </>
                )}
                {row.status !== "rejected" && row.status !== "done" && (isAuthor || admin) && <button className="btn btn-ghost" onClick={() => act("rejected")}>{t("Reject")}</button>}
            </div>

            <h3 style={{ margin: "28px 0 12px" }}>{t("Discussion ({n})", { n: comments.length })}</h3>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {comments.map((c) => (
                    <div key={c.id} className="card review">
                        <Avatar name={c.user?.name} url={c.user?.avatar_url} />
                        <div className="grow"><div className="row"><b>{c.user?.name}</b><span className="caption">{ago(c.created_at)}</span></div><div style={{ marginTop: 4, whiteSpace: "pre-wrap" }}>{c.body}</div></div>
                    </div>
                ))}
                <textarea className="textarea" placeholder={t("Details, examples, links to playables where it is needed…")} value={text} onChange={(e) => setText(e.target.value)} />
                <div><button className="btn btn-primary" disabled={!text.trim()} onClick={send}>{t("Comment")}</button></div>
            </div>
        </div>
    );
}
