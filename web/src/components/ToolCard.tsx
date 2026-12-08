import { useRef } from "react";
import { Link } from "react-router-dom";
import { ago } from "../lib/format";
import { togglePick, usePack } from "../lib/store";
import { previewUrl } from "../lib/supabase";
import type { Tool } from "../lib/types";
import { Avatar, Icon, KindChip, SizeChip, StatusBadge } from "./ui";

export function ToolCard({ tool, liked, tour }: { tool: Tool; liked: boolean; tour?: boolean }) {
    const pack = usePack();
    const picked = !!pack[tool.id];
    const video = useRef<HTMLVideoElement>(null);
    const v = tool.latest;
    const cover = v?.preview.find((p) => p.startsWith("cover."));
    const loop = v?.preview.find((p) => p.startsWith("loop."));

    return (
        <Link to={`/t/${tool.id}`} className={`card tool-card${picked ? " selected" : ""}`} data-tour={tour ? "card" : undefined}
            onMouseEnter={() => video.current?.play().catch(() => {})}
            onMouseLeave={() => { if (video.current) { video.current.pause(); video.current.currentTime = 0; } }}>
            <div className="preview">
                {cover ? <img src={previewUrl(tool.id, v!.version, cover)} alt="" loading="lazy" /> : <div className="placeholder">{tool.id}</div>}
                {loop && <video ref={video} src={previewUrl(tool.id, v!.version, loop)} muted loop playsInline preload="none" />}
                <StatusBadge status={tool.status} verified={tool.verified} />
                <button className={`pick${picked ? " on" : ""}`} data-tour={tour ? "pick" : undefined} data-tip={picked ? "Remove from the set" : "Add to a set — get several tools with one command or one ZIP"}
                    onClick={(e) => { e.preventDefault(); togglePick(tool.id); }}>{picked ? Icon.check : Icon.plus}</button>
            </div>
            <div className="body">
                <div className="title"><h3>{tool.name}</h3><span className="caption mono">v{tool.latest_version ?? "—"}</span></div>
                <div className="summary">{tool.summary}</div>
                <div className="chips">
                    <KindChip kind={tool.kind} />
                    {tool.tags.slice(0, 3).map((t) => <span key={t} className="chip">{t}</span>)}
                </div>
                <div className="foot">
                    <Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} />
                    <span data-tip={`${tool.reviews_count} reviews`}><span className="stars">★</span> {tool.rating_avg ? Number(tool.rating_avg).toFixed(1) : "—"} ({tool.reviews_count})</span>
                    <span className="row" style={{ gap: 5, color: liked ? "var(--accent-soft)" : undefined }}>{Icon.thumb} {tool.likes_count}</span>
                    <SizeChip kb={v?.size_kb} />
                    <span className="grow" style={{ textAlign: "right" }}>{ago(tool.updated_at)}</span>
                </div>
            </div>
        </Link>
    );
}
