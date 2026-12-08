import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ToolCard } from "../components/ToolCard";
import { fetchTools, myLikes } from "../lib/data";
import { KIND_LABEL } from "../lib/format";
import type { Profile, Tool } from "../lib/types";

type Sort = "popular" | "new" | "updated" | "rating";

/** Every word must match somewhere; a word may be misspelt by a letter if it is long enough. */
function matches(tool: Tool, q: string): number {
    const hay = `${tool.id} ${tool.name} ${tool.summary} ${tool.tags.join(" ")} ${tool.kind}`.toLowerCase();
    let score = 0;
    for (const word of q.toLowerCase().split(/\s+/).filter(Boolean)) {
        if (tool.name.toLowerCase().includes(word) || tool.id.includes(word)) score += 3;
        else if (hay.includes(word)) score += 1;
        else if (word.length >= 4 && hay.split(/[^a-z0-9]+/).some((w) => near(w, word))) score += 0.5;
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
            rating: (t) => Number(t.rating_avg ?? 0) * 100 + t.reviews_count,
        };
        return list.sort((a, b) => (q ? b.score - a.score : 0) || by[sort](b.t) - by[sort](a.t)).map((x) => x.t);
    }, [tools, q, kind, tag, status, sort, mine, me.id]);

    return (
        <div className="page">
            {mine && <div className="row" style={{ marginBottom: 18 }}><h2>My tools</h2><span className="muted">— tools you own. Maintainer rights are on each tool's page.</span></div>}
            <div className="filters" data-tour="filters">
                <select className="select" value={kind} onChange={(e) => setKind(e.target.value)} data-tip="Where the tool lives: in the game's build, only in development, in build scripts, or only for Claude Code.">
                    <option value="">Type: all</option>
                    {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
                <select className="select" value={tag} onChange={(e) => setTag(e.target.value)}>
                    <option value="">Tags: all</option>
                    {tags.map((t) => <option key={t}>{t}</option>)}
                </select>
                <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="active">Status: not deprecated</option>
                    <option value="verified">Verified</option>
                    <option value="stable">Stable</option>
                    <option value="experimental">Experimental</option>
                    <option value="deprecated">Deprecated</option>
                    <option value="">Everything</option>
                </select>
                <div className="grow" />
                <select className="select" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    <option value="popular">Sort: Popular</option>
                    <option value="new">Sort: New</option>
                    <option value="updated">Sort: Recently updated</option>
                    <option value="rating">Sort: Top rated</option>
                </select>
            </div>
            {error && <div className="empty">Could not load the catalog: {error}</div>}
            {!tools && !error && <div className="empty">Loading…</div>}
            {tools && !shown.length && (
                <div className="empty">
                    {q ? <>Nothing matches “{q}”.</> : mine ? <>You have not published a tool yet.</> : <>No tools yet.</>}
                    <div style={{ marginTop: 12 }}><Link className="btn" to="/publish">How to publish a tool</Link></div>
                </div>
            )}
            <div className="grid">{shown.map((t, i) => <ToolCard key={t.id} tool={t} liked={likes.has(t.id)} tour={i === 0} />)}</div>
        </div>
    );
}
