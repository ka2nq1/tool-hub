import { useEffect, useLayoutEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { saveOnboarding } from "../lib/data";
import { t } from "../lib/i18n";
import type { Profile } from "../lib/types";

/** English keys, shown through t(). Each step points at an element marked data-tour="<id>"; a missing element is skipped. */
const STEPS: { id: string; title: string; text: string }[] = [
    { id: "search", title: "Find a tool", text: "Search by name, tag or what it does — a typo is fine. ⌘K jumps here from anywhere." },
    { id: "filters", title: "Narrow it down", text: "Type tells where a tool lives: in the game's build, only in development, or only for Claude Code." },
    { id: "card", title: "Open a tool", text: "Its page has the live demo, the parts you can take and a prompt that has Claude Code install and integrate it." },
    { id: "pick", title: "Take several at once", text: "+ adds a tool to a set: one Claude Code prompt, a share link or one ZIP for all of them." },
    { id: "requests", title: "Missing something?", text: "Request it. Others vote, someone takes it, publishing the tool closes the request." },
    { id: "publish", title: "Share your own", text: "Anyone can publish. You own it and choose who else may update it." },
    { id: "help", title: "Help is here", text: "How everything works, and this tour again." },
    { id: "feedback", title: "Tell us", text: "Something wrong with ToolHub itself? One click." },
];

export function Tour({ me, onDone }: { me: Profile; onDone: () => void }) {
    const [i, setI] = useState(0);
    const [box, setBox] = useState<DOMRect | null>(null);
    const navigate = useNavigate();
    useEffect(() => { navigate("/"); }, []);

    useLayoutEffect(() => {
        let tries = 0;
        const find = () => {
            const el = document.querySelector(`[data-tour="${STEPS[i].id}"]`);
            if (el) { el.scrollIntoView({ block: "nearest" }); setBox(el.getBoundingClientRect()); return; }
            if (tries++ < 10) setTimeout(find, 100); // the catalog may still be loading
            else if (i < STEPS.length - 1) setI(i + 1); else finish("done");
        };
        find();
        const onResize = () => { const el = document.querySelector(`[data-tour="${STEPS[i].id}"]`); if (el) setBox(el.getBoundingClientRect()); };
        addEventListener("resize", onResize);
        return () => removeEventListener("resize", onResize);
    }, [i]);

    const finish = (state: "done" | "skipped") => {
        saveOnboarding({ ...me.onboarding, tour: state }).catch(() => {});
        onDone();
    };
    if (!box) return null;
    const step = STEPS[i];
    const below = box.bottom + 180 < innerHeight;
    const left = Math.min(Math.max(12, box.left + box.width / 2 - 160), innerWidth - 332);
    return (
        <div style={{ position: "fixed", inset: 0, zIndex: 90 }}>
            <div style={{ position: "fixed", left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12, borderRadius: 12,
                boxShadow: "0 0 0 9999px rgba(5,6,10,.72)", outline: "2px solid var(--accent)", transition: "all .25s ease", pointerEvents: "none" }} />
            <div className="card" style={{ position: "fixed", left, width: 320, padding: 16, display: "flex", flexDirection: "column", gap: 10, transition: "all .25s ease",
                ...(below ? { top: box.bottom + 14 } : { top: Math.max(12, box.top - 14 - 160) }) }}>
                <div className="row"><b className="grow">{t(step.title)}</b><span className="caption">{i + 1}/{STEPS.length}</span></div>
                <div className="muted" style={{ fontSize: 13, lineHeight: "19px" }}>{t(step.text)}</div>
                <div className="row">
                    <button className="btn btn-ghost btn-sm" onClick={() => finish("skipped")}>{t("Skip")}</button>
                    <div className="grow" />
                    {i > 0 && <button className="btn btn-sm" onClick={() => setI(i - 1)}>{t("Back")}</button>}
                    <button className="btn btn-primary btn-sm" onClick={() => (i < STEPS.length - 1 ? setI(i + 1) : finish("done"))}>{i < STEPS.length - 1 ? t("Next") : t("Done")}</button>
                </div>
            </div>
        </div>
    );
}

/** The offer — once, in a corner, never blocking. "Later" means never again; the tour stays in "?". */
export function TourOffer({ me, onStart, onDismiss }: { me: Profile; onStart: () => void; onDismiss: () => void }) {
    return (
        <div className="card" style={{ position: "fixed", right: 24, bottom: 84, zIndex: 35, width: 300, padding: 16, display: "flex", flexDirection: "column", gap: 10, borderColor: "var(--accent-line)" }}>
            <b>✦ {t("Want a 40-second tour?")}</b>
            <div className="muted" style={{ fontSize: 13 }}>{t("How to find, take and share tools in ToolHub.")}</div>
            <div className="row">
                <button className="btn btn-primary btn-sm" onClick={onStart}>{t("Show me")}</button>
                <button className="btn btn-ghost btn-sm" onClick={() => { saveOnboarding({ ...me.onboarding, tour: "later" }).catch(() => {}); onDismiss(); }}>{t("Later")}</button>
            </div>
        </div>
    );
}
