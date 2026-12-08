import { useEffect, useState } from "react";
import { Avatar } from "../components/ui";
import { fetchFeedback, setFeedbackStatus, type FeedbackRow } from "../lib/data";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { toastError } from "../lib/store";
import type { Profile } from "../lib/types";

const KIND: Record<FeedbackRow["kind"], { label: string; cls: string }> = {
    bug: { label: "Bug", cls: "badge badge-experimental" },
    idea: { label: "Idea", cls: "badge badge-stable" },
    other: { label: "Other", cls: "badge badge-deprecated" },
};

/** /admin/feedback — what people sent with the Feedback button. Admins only (the database agrees). */
export function AdminFeedback({ me, onSeen }: { me: Profile; onSeen: () => void }) {
    const [rows, setRows] = useState<FeedbackRow[] | null>(null);
    const [filter, setFilter] = useState<"open" | FeedbackRow["status"] | "">("open");
    useEffect(() => { fetchFeedback().then(setRows); }, []);
    if (me.role !== "admin") return <div className="page empty">{t("Only the ToolHub admin sees feedback.")}</div>;
    if (!rows) return <div className="page empty">{t("Loading…")}</div>;

    const set = async (row: FeedbackRow, status: FeedbackRow["status"]) => {
        try {
            await setFeedbackStatus(row.id, status);
            setRows(rows.map((r) => (r.id === row.id ? { ...r, status } : r)));
            onSeen();
        } catch (e) { toastError(e); }
    };
    const shown = rows.filter((r) => (filter === "open" ? r.status !== "done" : !filter || r.status === filter));

    return (
        <div className="page" style={{ maxWidth: 980 }}>
            <div className="row" style={{ marginBottom: 18 }}>
                <h2 className="grow">{t("Feedback")}</h2>
                <select className="select" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)}>
                    <option value="open">{t("Not done")} ({rows.filter((r) => r.status !== "done").length})</option>
                    <option value="new">{t("New")} ({rows.filter((r) => r.status === "new").length})</option>
                    <option value="seen">{t("Seen")}</option>
                    <option value="done">{t("Done")}</option>
                    <option value="">{t("All")} ({rows.length})</option>
                </select>
            </div>
            {!shown.length && <div className="empty card">{t("Nothing here.")}</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {shown.map((r) => (
                    <div key={r.id} className="card review" style={{ opacity: r.status === "done" ? 0.6 : 1 }}>
                        <Avatar name={r.user?.name} url={r.user?.avatar_url} size="lg" />
                        <div className="grow">
                            <div className="row" style={{ flexWrap: "wrap" }}>
                                <b>{r.user?.name ?? "—"}</b><span className="caption">{r.user?.email}</span>
                                <span className={KIND[r.kind].cls}>{t(KIND[r.kind].label)}</span>
                                {r.status === "new" && <span className="dot" style={{ background: "var(--accent)" }} title="new" />}
                                <div className="grow" /><span className="caption">{ago(r.created_at)}{r.page ? ` · ${t("from {page}", { page: r.page })}` : ""}</span>
                            </div>
                            <div style={{ marginTop: 8, whiteSpace: "pre-wrap" }}>{r.body}</div>
                            <div className="row" style={{ marginTop: 10 }}>
                                {r.status === "new" && <button className="btn btn-sm" onClick={() => set(r, "seen")}>{t("Mark seen")}</button>}
                                {r.status !== "done" && <button className="btn btn-sm" onClick={() => set(r, "done")}>{t("Done")}</button>}
                                {r.status === "done" && <button className="btn btn-ghost btn-sm" onClick={() => set(r, "seen")}>{t("Reopen")}</button>}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
