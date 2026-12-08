import { useState } from "react";
import { Icon } from "../components/ui";
import { t } from "../lib/i18n";
import { publishPrompt } from "../lib/prompt";
import { copy } from "../lib/store";

const steps: [string, string, string][] = [
    ["Install the CLI (once)", "git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm install && npm run link", "Adds the `toolhub` command and the Claude Code skills /toolhub and /toolhub-new."],
    ["Sign in (once)", "toolhub login", "Google in the browser, your @hitplay.games account."],
    ["Start from the template", "toolhub create my-tool && cd my-tool && npm install", "Code in files/ (mirrors the playable), docs, and a demo on the demo shell. Or ask Claude: /toolhub-new — it makes a tool from code you already have."],
    ["Make the demo", "npm run demo", "demo/main.ts: show the tool the way a playable uses it, with the knobs that matter. Then toolhub preview shoots cover and loop for the card into demo/preview/."],
    ["Write INTEGRATION.md", "", "The guide Claude Code integrates from: what to connect from the project (meshes, textures, objects) and where the lines go."],
    ["Check and publish", "toolhub check && toolhub publish", "A new id becomes your tool. Each version is published once — bump the version for the next one."],
];

export function Publish() {
    const prompt = publishPrompt();
    const [full, setFull] = useState(false);
    return (
        <div className="page" style={{ maxWidth: 900 }}>
            <h2>{t("Publish a tool")}</h2>
            <div className="muted" style={{ margin: "8px 0 24px" }}>{t("Tools are published from their folder with the CLI, so the files, docs and demo that reach the catalog are exactly the ones you tested. Anyone signed in can publish; you own what you publish and choose who else may update it.")}</div>

            <div className="card install">
                <b>{t("Publish with Claude Code")}</b>
                <div className="muted" style={{ fontSize: 13 }}>{t("Paste this prompt into Claude Code in the project where the tool lives and describe the tool in the first line. Claude installs the CLI and the /toolhub-new skill if they are missing, packages the tool, asks you a few questions and builds the demo, then publishes it to ToolHub.")}</div>
                <div className="row">
                    <span className="caption grow">{t("Prompt for Claude Code")}</span>
                    <button className="btn btn-ghost btn-sm" onClick={() => setFull(!full)}>{full ? t("Collapse") : t("Show all")}</button>
                </div>
                <div className={`cmd prompt${full ? " full" : ""}`} onClick={() => !full && setFull(true)}><span>{prompt}</span></div>
                <button className="btn btn-primary" onClick={() => copy(prompt)}>{Icon.copy} {t("Copy prompt")}</button>
                <div className="muted" style={{ fontSize: 13 }}>{t("The skill lives in the ToolHub repo: skills/toolhub-new. npm run link in ~/projects/tool-hub links it into ~/.claude/skills — the prompt does this itself.")}</div>
            </div>

            <details className="more">
                <summary>{t("Publish by hand")}</summary>
                <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "0 16px 16px" }}>
                    {steps.map(([title, cmd, text], i) => (
                        <div key={title} className="card" style={{ padding: 16, display: "flex", gap: 16 }}>
                            <span className="avatar avatar-lg">{i + 1}</span>
                            <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                <b>{t(title)}</b>
                                {cmd && <div className="cmd"><span>{cmd}</span><button className="btn btn-ghost btn-sm" onClick={() => copy(cmd)}>{Icon.copy}</button></div>}
                                <div className="muted" style={{ fontSize: 13 }}>{t(text)}</div>
                            </div>
                        </div>
                    ))}
                    <div className="row">
                        <a className="btn" href="https://github.com/ka2nq1/tool-hub/blob/main/docs/adding-a-tool.md" target="_blank" rel="noreferrer">{t("Full guide")}</a>
                        <a className="btn" href="https://github.com/ka2nq1/tool-hub/blob/main/docs/manifest.md" target="_blank" rel="noreferrer">{t("toolhub.json reference")}</a>
                    </div>
                </div>
            </details>
        </div>
    );
}
