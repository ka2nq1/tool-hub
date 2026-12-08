import { Link } from "react-router-dom";
import { ago } from "../lib/format";
import { t } from "../lib/i18n";
import { toolText } from "../lib/localize";
import { togglePick, usePack } from "../lib/store";
import { previewUrl } from "../lib/supabase";
import type { Tool } from "../lib/types";
import { Avatar, Icon, KindChip, StatusBadge, usePreviewVideo } from "./ui";

export function ToolCard({ tool, liked, onLike, tour }: { tool: Tool; liked: boolean; onLike: () => void; tour?: boolean }) {
    const pack = usePack();
    const picked = !!pack[tool.id];
    const preview = usePreviewVideo();
    const v = tool.latest;
    const cover = v?.preview.find((p) => p.startsWith("cover."));
    const loop = v?.preview.find((p) => p.startsWith("loop."));
    const text = toolText(tool);

    return (
        <Link to={`/t/${tool.id}`} className={`card tool-card${picked ? " selected" : ""}`} data-tour={tour ? "card" : undefined}
            onMouseEnter={preview.start} onMouseLeave={preview.stop}>
            <div className="preview">
                {cover ? <img src={previewUrl(tool.id, v!.version, cover)} alt="" loading="lazy" /> : <div className="placeholder">{tool.id}</div>}
                {loop && <video {...preview.videoProps} src={previewUrl(tool.id, v!.version, loop)} />}
                <StatusBadge status={tool.status} verified={tool.verified} />
                <button className={`pick${picked ? " on" : ""}`} data-tour={tour ? "pick" : undefined} data-tip={picked ? t("Remove from the set") : t("Add to a set — get several tools with one command or one ZIP")}
                    onClick={(e) => { e.preventDefault(); togglePick(tool.id); }}>{picked ? Icon.check : Icon.plus}</button>
            </div>
            <div className="body">
                <div className="title"><h3>{text.name}</h3><span className="caption mono">v{tool.latest_version ?? "—"}</span></div>
                <div className="summary">{text.summary}</div>
                <div className="chips">
                    <KindChip kind={tool.kind} />
                    {tool.tags.slice(0, 3).map((tag) => <span key={tag} className="chip">{tag}</span>)}
                </div>
                <div className="foot">
                    <Avatar name={tool.owner?.name} url={tool.owner?.avatar_url} />
                    <button className={`like${liked ? " on" : ""}`} data-tip={liked ? t("You like it") : t("Like — tells others it is worth a look")}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); onLike(); }}>{Icon.thumb} {tool.likes_count}</button>
                    <span data-tip={t("Installs and updates reported by the CLI")}>↓ {tool.downloads_count}</span>
                    <span className="grow" style={{ textAlign: "right" }}>{ago(tool.updated_at)}</span>
                </div>
            </div>
        </Link>
    );
}
