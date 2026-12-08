import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import type { Profile } from "../lib/types";
import { Avatar, Icon } from "./ui";

export function TopBar({ me, newFeedback, onTour }: { me: Profile | null; newFeedback: number; onTour: () => void }) {
    const [params] = useSearchParams();
    const [q, setQ] = useState(params.get("q") ?? "");
    const [help, setHelp] = useState(false);
    const [menu, setMenu] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    const navigate = useNavigate();

    useEffect(() => setQ(params.get("q") ?? ""), [params]);
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); input.current?.focus(); }
            if (e.key === "Escape") { setHelp(false); setMenu(false); }
        };
        addEventListener("keydown", onKey);
        return () => removeEventListener("keydown", onKey);
    }, []);

    const search = (value: string) => {
        setQ(value);
        navigate(value ? `/?q=${encodeURIComponent(value)}` : "/", { replace: location.pathname === "/" });
    };

    return (
        <header className="topbar">
            <Link to="/" className="logo"><img src="/logo.svg" alt="" />ToolHub</Link>
            <nav className="nav">
                <NavLink to="/" end>Catalog</NavLink>
                <NavLink to="/requests" data-tour="requests">Requests</NavLink>
                <NavLink to="/mine">My tools</NavLink>
            </nav>
            <div className="search" data-tour="search">
                {Icon.search}
                <input ref={input} className="input" placeholder="Search tools, effects, tags…" value={q} onChange={(e) => search(e.target.value)} />
                <span className="kbd">⌘K</span>
            </div>
            <div style={{ position: "relative" }}>
                <button className="btn btn-icon" onClick={() => setHelp(!help)} data-tip="How ToolHub works" data-tour="help">?</button>
                {help && (
                    <div className="card popover" onMouseLeave={() => setHelp(false)}>
                        <h3 style={{ fontSize: 16 }}>How ToolHub works</h3>
                        <div className="muted" style={{ fontSize: 13, lineHeight: "19px" }}>
                            Every tool is a folder of files copied into the playable, tracked so updates keep your local fixes.
                            Pick a tool, choose its parts, copy the command — or select several tools for one command or a ZIP.
                            Claude Code reads each tool's integration guide by itself after install.
                        </div>
                        <div className="cmd"><span>git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm run link</span></div>
                        <div className="row">
                            <Link className="btn btn-sm" to="/help" onClick={() => setHelp(false)}>Help</Link>
                            <button className="btn btn-sm" onClick={() => { setHelp(false); onTour(); }}>Take the tour</button>
                            <Link className="btn btn-sm" to="/publish" onClick={() => setHelp(false)}>Add a tool</Link>
                        </div>
                    </div>
                )}
            </div>
            <Link to="/publish" className="btn btn-primary" data-tour="publish">{Icon.plus} Publish tool</Link>
            <div style={{ position: "relative" }}>
                <button className="btn btn-ghost btn-icon" onClick={() => setMenu(!menu)}><Avatar name={me?.name} url={me?.avatar_url} /></button>
                {newFeedback > 0 && <span className="dot" style={{ position: "absolute", right: 2, top: 2, background: "var(--accent)", pointerEvents: "none" }} />}
                {menu && (
                    <div className="card menu" onMouseLeave={() => setMenu(false)}>
                        <div style={{ padding: "8px 10px" }}><div>{me?.name}</div><div className="caption">{me?.email}{me?.role === "admin" ? " · admin" : ""}</div></div>
                        <Link to="/mine" onClick={() => setMenu(false)}>My tools</Link>
                        {me?.role === "admin" && <Link to="/admin/feedback" onClick={() => setMenu(false)}>Feedback{newFeedback ? ` · ${newFeedback} new` : ""}</Link>}
                        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
                    </div>
                )}
            </div>
        </header>
    );
}
