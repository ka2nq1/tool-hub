import { Link } from "react-router-dom";

const SECTIONS: [string, string, React.ReactNode][] = [
    ["what", "What ToolHub is", <>The team's tools for building playables — effects, editors, cinematics, build scripts, Claude Code skills. Each one is isolated, has a demo and a guide Claude Code integrates from. A tool goes into a playable as files, not a package, so you can read and fix it; ToolHub remembers what it copied, so an update never overwrites your fixes.</>],
    ["cli", "Install the CLI (once)", <><pre><code>git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub{"\n"}cd ~/projects/tool-hub && npm install && npm run link{"\n"}toolhub login</code></pre>This adds the <code>toolhub</code> command and the Claude Code skills <code>/toolhub</code> (find, install, integrate) and <code>/toolhub-new</code> (make a tool from code).</>],
    ["take", "Take a tool", <>On a tool's page pick the parts you need (VFX Lab: only the effects you want, with or without the lab itself), copy the command and run it in the playable's root — or download the same as a ZIP. Parts it depends on come along. <code>--dry-run</code> shows what lands where before anything is written.</>],
    ["sets", "Several at once", <>Press <b>+</b> on cards to build a set, then “Get the set”: one command, a short link for a colleague (<code>toolhub add --pack id</code>), a prompt for Claude Code, or one ZIP.</>],
    ["claude", "Let Claude Code integrate it", <>After install each tool leaves <code>.claude/rules/toolhub-&lt;id&gt;.md</code> (always loaded) and its guide in <code>.toolhub/docs/&lt;id&gt;/</code>. Ask Claude to integrate — it knows where the guide is and what to look for in your project. Or just ask it for something (“put fire and snow from the hub”): the <code>/toolhub</code> skill finds and installs it.</>],
    ["update", "Update, and your fixes", <><code>toolhub status</code> shows what changed here and what is new in the hub. <code>toolhub update</code> brings new versions and leaves files you changed alone (merge by hand, then <code>toolhub resolve</code>). Fixed a bug in a tool's file? <code>toolhub push &lt;file&gt;</code> takes it back to the tool's source.</>],
    ["publish", "Publish your own", <>Anyone can publish; you own what you publish and add maintainers on its page. Start with <code>toolhub create</code> or <code>/toolhub-new</code>, make the demo, write INTEGRATION.md, then <code>toolhub preview</code> and <code>toolhub publish</code>. <Link to="/publish" style={{ color: "var(--accent-soft)" }}>Step by step →</Link></>],
    ["status", "Statuses", <><b>Experimental</b> — works for its author. <b>Stable</b> — used in real playables. <b>Verified</b> — checked by the admin: works, documented, has a demo. <b>Deprecated</b> — kept for old playables, hidden from the default catalog.</>],
    ["social", "Reviews, likes, requests", <>A review is tied to the version you used, so fixed problems do not count against newer ones; the author can reply. Likes tell others what is worth a look. Missing a tool? <Link to="/requests" style={{ color: "var(--accent-soft)" }}>Request it</Link> — others vote, someone takes it.</>],
];

export function Help({ onTour }: { onTour: () => void }) {
    return (
        <div className="page" style={{ maxWidth: 900 }}>
            <div className="row" style={{ marginBottom: 20 }}>
                <h2 className="grow">Help</h2>
                <button className="btn" onClick={onTour}>Take the tour</button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {SECTIONS.map(([id, title, body]) => (
                    <div key={id} id={id} className="card markdown" style={{ padding: "16px 20px", maxWidth: "none" }}>
                        <h3 style={{ margin: "0 0 8px" }}>{title}</h3>
                        <div className="muted" style={{ color: "var(--text)" }}>{body}</div>
                    </div>
                ))}
            </div>
        </div>
    );
}
