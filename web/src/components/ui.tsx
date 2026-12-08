import DOMPurify from "dompurify";
import { marked } from "marked";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { initials, KIND_LABEL, KIND_TIP } from "../lib/format";
import { t } from "../lib/i18n";
import type { Status } from "../lib/types";

export const Icon = {
    search: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
    plus: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M12 5v14M5 12h14" /></svg>,
    check: <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="m5 12 5 5 9-10" /></svg>,
    thumb: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M7 10v11H3V10zM7 10l4-8a3 3 0 0 1 3 3v4h6a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.6 21H7" /></svg>,
    copy: <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>,
    download: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v12m0 0-5-5m5 5 5-5M4 21h16" /></svg>,
    chat: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a8 8 0 0 1-8 8H4l2.5-3A8 8 0 1 1 21 12z" /></svg>,
};

export function Avatar({ name, url, size }: { name?: string | null; url?: string | null; size?: "lg" }) {
    const cls = `avatar${size === "lg" ? " avatar-lg" : ""}`;
    return url ? <img className={cls} src={url} alt={name ?? ""} referrerPolicy="no-referrer" title={name ?? ""} /> : <span className={cls} title={name ?? ""}>{initials(name)}</span>;
}

export function StatusBadge({ status, verified }: { status: Status; verified: boolean }) {
    if (verified) return <span className="badge badge-verified" data-tip={t("Verified — checked by an admin: works, documented, has a demo.")}>{Icon.check} {t("Verified")}</span>;
    if (status === "experimental") return <span className="badge badge-experimental" data-tip={t("Experimental — works for its author; expect rough edges and breaking changes.")}>⚗ {t("Experimental")}</span>;
    if (status === "deprecated") return <span className="badge badge-deprecated" data-tip={t("Deprecated — kept for old playables; do not start new work with it.")}>{t("Deprecated")}</span>;
    return <span className="badge badge-stable" data-tip={t("Stable — used in real playables; breaking changes go through a major version.")}>{t("Stable")}</span>;
}

export function KindChip({ kind }: { kind: string }) {
    return <span className="chip chip-accent" data-tip={KIND_TIP[kind] && t(KIND_TIP[kind])}>{KIND_LABEL[kind] ? t(KIND_LABEL[kind]) : kind}</span>;
}

export function SizeChip({ kb }: { kb: number | null | undefined }) {
    if (kb == null) return null;
    return <span className="chip" data-tip={t("What the default install adds to the playable's build (shipped src/ files, before minification).")}>+{kb} KB</span>;
}

export function Markdown({ text, empty }: { text: string | null | undefined; empty: ReactNode }) {
    const html = useMemo(() => (text ? DOMPurify.sanitize(marked.parse(text, { async: false }) as string) : ""), [text]);
    if (!text) return <div className="empty">{empty}</div>;
    return <div className="markdown" dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Rendered into <body>: an ancestor with a filter or transform (the top bar's blur) would otherwise pin `position: fixed` to itself. */
export function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
    return createPortal(
        <div className="modal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="card modal">{children}</div>
        </div>,
        document.body,
    );
}

/**
 * Cover + loop video for previews. The video is shown only while it plays: paused at 0 it would
 * cover the picture with its first frame, which in a recorded demo is the page still loading (black).
 * For the same reason playback skips the first second of a recording longer than 3 s.
 */
export function usePreviewVideo() {
    const ref = useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = useState(false);
    return {
        playing,
        start: () => ref.current?.play().catch(() => {}),
        stop: () => {
            setPlaying(false);
            if (ref.current) { ref.current.pause(); ref.current.currentTime = 0; }
        },
        videoProps: {
            ref,
            muted: true,
            loop: true,
            playsInline: true,
            preload: "none" as const,
            style: { opacity: playing ? 1 : 0, transition: "opacity .2s" },
            onPlaying: () => setPlaying(true),
            onTimeUpdate: (e: React.SyntheticEvent<HTMLVideoElement>) => {
                const v = e.currentTarget;
                if (v.duration > 3 && v.currentTime < 1) v.currentTime = 1;
            },
        },
    };
}
