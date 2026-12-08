import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ToolCard } from "../components/ToolCard";
import { fetchTools, myLikes, setLike } from "../lib/data";
import { toastError } from "../lib/store";
import { KIND_LABEL } from "../lib/format";
import { t } from "../lib/i18n";
import type { Profile, Tool } from "../lib/types";

type Sort = "popular" | "new" | "updated" | "installs";

/** Every word must match somewhere; a word may be misspelt by a letter if it is long enough. */
function matches(tool: Tool, q: string): number {
    const tr = Object.values(tool.i18n ?? {}).map((x) => `${x.name ?? ""} ${x.summary ?? ""}`).join(" ");
    const hay = `${tool.id} ${tool.name} ${tool.summary} ${tr} ${tool.tags.join(" ")} ${tool.kind}`.toLowerCase();
    let score = 0;
    for (const word of q.toLowerCase().split(/\s+/).filter(Boolean)) {
        if (tool.name.toLowerCase().includes(word) || tool.id.includes(word) || Object.values(tool.i18n ?? {}).some((x) => x.name?.toLowerCase().includes(word))) score += 3;
        else if (hay.includes(word)) score += 1;
        else if (word.length >= 4 && hay.split(/[^a-zа-яіїєґ0-9]+/).some((w) => near(w, word))) score += 0.5;
        else return 0;
    }
    return score;
}

function near(a: string, b: string): boolean {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { i++; j++; continue; }
        if (++edits > 1) return false;
        if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
}

export function Catalog({ me, mine }: { me: Profile; mine?: boolean }) {
    const [params] = useSearchParams();
    const q = params.get("q") ?? "";
    const [tools, setTools] = useState<Tool[] | null>(null);
    const [likes, setLikes] = useState<Set<string>>(new Set());
    const [kind, setKind] = useState("");
    const [tag, setTag] = useState("");
    const [status, setStatus] = useState("active");
    const [sort, setSort] = useState<Sort>("popular");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchTools().then(setTools).catch((e) => setError(e.message));
        myLikes().then(setLikes).catch(() => {});
    }, []);

    const tags = useMemo(() => [...new Set((tools ?? []).flatMap((t) => t.tags))].sort(), [tools]);
    const shown = useMemo(() => {
        let list = (tools ?? []).map((t) => ({ t, score: q ? matches(t, q) : 1 })).filter((x) => x.score > 0);
        if (mine) list = list.filter(({ t }) => t.owner_id === me.id);
        if (kind) list = list.filter(({ t }) => t.kind === kind);
        if (tag) list = list.filter(({ t }) => t.tags.includes(tag));
        if (status === "active") list = list.filter(({ t }) => t.status !== "deprecated");
        else if (status === "verified") list = list.filter(({ t }) => t.verified);
        else if (status) list = list.filter(({ t }) => t.status === status);
        const by: Record<Sort, (t: Tool) => number> = {
            popular: (t) => t.likes_count * 3 + t.downloads_count + (t.verified ? 5 : 0),
            new: (t) => +new Date(t.created_at),
            updated: (t) => +new Date(t.updated_at),
            installs: (t) => t.downloads_count,
        };
        return list.sort((a, b) => (q ? b.score - a.score : 0) || by[sort](b.t) - by[sort](a.t)).map((x) => x.t);
    }, [tools, q, kind, tag, status, sort, mine, me.id]);

    // Optimistic: the heart flips at once, and flips back if the database says no.
    const like = async (tool: Tool) => {
        const on = !likes.has(tool.id);
        const apply = (value: boolean) => {
            setLikes((s) => { const n = new Set(s); value ? n.add(tool.id) : n.delete(tool.id); return n; });
            setTools((list) => list?.map((x) => (x.id === tool.id ? { ...x, likes_count: x.likes_count + (value === on ? (on ? 1 : -1) : 0) } : x)) ?? null);
        };
        apply(on);
        try { await setLike(tool.id, on); }
        catch (e) {
            setLikes((s) => { const n = new Set(s); on ? n.delete(tool.id) : n.add(tool.id); return n; });
            setTools((list) => list?.map((x) => (x.id === tool.id ? { ...x, likes_count: x.likes_count + (on ? -1 : 1) } : x)) ?? null);
            toastError(e);
        }
    };

    return (
        <div className="page">
            {mine && <div className="row" style={{ marginBottom: 18 }}><h2>{t("My tools")}</h2><span className="muted">{t("— tools you own. Maintainer rights are on each tool's page.")}</span></div>}
            <div className="filters" data-tour="filters">
                <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} data-tip={t("Where the tool lives: in the game's build, only in development, in build scripts, or only for Claude Code.")}>
                    <option value="">{t("Type: all")}</option>
                    {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{t(label)}</option>)}
                </select>
                <select className="select" value={tag} onChange={(e) => setTag(e.target.value)}>
                    <option value="">{t("Tags: all")}</option>
                    {tags.map((t) => <option key={t}>{t}</option>)}
                </select>
                <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="active">{t("Status: not deprecated")}</option>
                    <option value="verified">{t("Verified")}</option>
                    <option value="stable">{t("Stable")}</option>
                    <option value="experimental">{t("Experimental")}</option>
                    <option value="deprecated">{t("Deprecated")}</option>
                    <option value="">{t("Everything")}</option>
                </select>
                <div className="grow" />
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    <option value="popular">{t("Sort: Popular")}</option>
                    <option value="new">{t("Sort: New")}</option>
                    <option value="updated">{t("Sort: Recently updated")}</option>
                    <option value="installs">{t("Sort: Most installed")}</option>
                </select>
            </div>
            {error && <div className="empty">{t("Could not load the catalog: {error}", { error })}</div>}
            {!tools && !error && <div className="empty">{t("Loading…")}</div>}
            {tools && !shown.length && (
                <div className="empty">
                    {q ? t("Nothing matches “{q}”.", { q }) : mine ? t("You have not published a tool yet.") : t("No tools yet.")}
                    <div style={{ marginTop: 12 }}><Link className="btn" to="/publish">{t("How to publish a tool")}</Link></div>
                </div>
            )}
            <div className="grid">{shown.map((t, i) => <ToolCard key={t.id} tool={t} liked={likes.has(t.id)} onLike={() => like(t)} tour={i === 0} />)}</div>
        </div>
    );
}
