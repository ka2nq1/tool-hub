import { Icon } from "../components/ui";
import { t } from "../lib/i18n";
import { copy } from "../lib/store";

const steps: [string, string, string][] = [
    ["Install the CLI (once)", "git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm run link", "Adds the `toolhub` command and the Claude Code skills /toolhub and /toolhub-new."],
    ["Sign in (once)", "toolhub login", "Google in the browser, your @hitplay.games account."],
    ["Start from the template", "toolhub create my-tool && cd my-tool && npm install", "Code in files/ (mirrors the playable), docs, and a demo on the demo shell. Or ask Claude: /toolhub-new — it makes a tool from code you already have."],
    ["Make the demo", "npm run demo", "demo/main.ts: show the tool the way a playable uses it, with the knobs that matter. Put cover.webp and loop.webm into demo/preview/."],
    ["Write INTEGRATION.md", "", "The guide Claude Code integrates from: what to connect from the project (meshes, textures, objects) and where the lines go."],
    ["Check and publish", "toolhub check && toolhub publish", "A new id becomes your tool. Each version is published once — bump the version for the next one."],
];

export function Publish() {
    return (
        <div className="page" style={{ maxWidth: 900 }}>
            <h2>{t("Publish a tool")}</h2>
            <div className="muted" style={{ margin: "8px 0 24px" }}>{t("Tools are published from their folder with the CLI, so the files, docs and demo that reach the catalog are exactly the ones you tested. Anyone signed in can publish; you own what you publish and choose who else may update it.")}</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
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
            </div>
            <div className="row" style={{ marginTop: 20 }}>
                <a className="btn" href="https://github.com/ka2nq1/tool-hub/blob/main/docs/adding-a-tool.md" target="_blank" rel="noreferrer">{t("Full guide")}</a>
                <a className="btn" href="https://github.com/ka2nq1/tool-hub/blob/main/docs/manifest.md" target="_blank" rel="noreferrer">{t("toolhub.json reference")}</a>
            </div>
        </div>
    );
}
