import { useState } from "react";
import { t } from "../lib/i18n";
import { isLocalized } from "../lib/localize";
import type { Manifest, Tool } from "../lib/types";
import { Modal } from "./ui";

const EXAMPLE = `my-tool/
  toolhub.json
  i18n/
    uk.json         name, summary, description, groups, modules
    README.uk.md    detailed description (optional)`;

const EXAMPLE_JSON = `{
  "name": "VFX-лаба",
  "summary": "Ефекти на three.js для плеєблів і лаба, щоб тюнити їх наживо.",
  "description": "Коротко: що це, коли брати, з чого складається.",
  "groups": { "Water": "Вода" },
  "modules": { "effect/firepit": "Вогнище — іскри, жар, дим" }
}`;

/** "UA · EN" or "EN only" next to the status; a click explains what is translated and how to add it. */
export function LocalizationBadge({ tool, manifest }: { tool: Tool; manifest?: Manifest }) {
    const [open, setOpen] = useState(false);
    const done = isLocalized(tool, manifest);
    return (
        <>
            <button className={`badge ${done ? "badge-stable" : "badge-experimental"} badge-btn`} onClick={() => setOpen(true)}
                data-tip={done ? t("Described in Ukrainian and English — click for details") : t("Described in English only — click to see how the author adds Ukrainian")}>
                🌐 {done ? "UA · EN" : t("EN only")}
            </button>
            {open && <LocalizationInfo tool={tool} manifest={manifest} onClose={() => setOpen(false)} />}
        </>
    );
}

function LocalizationInfo({ tool, manifest, onClose }: { tool: Tool; manifest?: Manifest; onClose: () => void }) {
    const uk = { ...tool.i18n?.uk, ...manifest?.i18n?.uk };
    const parts = manifest ? Object.keys(manifest.modules).filter((n) => n && manifest.modules[n].summary) : [];
    const partsDone = parts.filter((n) => manifest?.i18n?.uk?.modules?.[n]).length;
    const rows: [string, boolean | null][] = [
        [t("Name and summary"), !!(uk.name || uk.summary)],
        [t("Short description"), (manifest?.description ?? tool.description) ? !!uk.description : null],
        [t("Detailed description (README)"), manifest ? !!manifest.i18n?.uk?.readme : null],
    ];
    return (
        <Modal onClose={onClose}>
            <h3>{t("Localization")}</h3>
            <div className="muted" style={{ fontSize: 13, lineHeight: "19px" }}>
                {isLocalized(tool, manifest)
                    ? t("This tool's texts on ToolHub are in English and Ukrainian. Whatever is not translated is shown in English.")
                    : t("This tool's texts on ToolHub are in English only. Its author can add Ukrainian — the tool works the same either way.")}
            </div>
            <table className="table">
                <tbody>
                    {rows.map(([label, ok]) => <tr key={label}><td>{label}</td><td className="muted" style={{ textAlign: "right" }}>{ok === null ? t("not in this tool") : ok ? "✓ UA" : "EN"}</td></tr>)}
                    {parts.length > 0 && <tr><td>{t("Parts")}</td><td className="muted" style={{ textAlign: "right" }}>{partsDone}/{parts.length} UA</td></tr>}
                </tbody>
            </table>
            <b>{t("How to localize a tool")}</b>
            <div className="caption" style={{ lineHeight: "17px" }}>{t("One rule for every tool: an i18n folder next to toolhub.json. Each file is optional; anything missing falls back to English.")}</div>
            <pre className="cmd" style={{ margin: 0 }}><span>{EXAMPLE}</span></pre>
            <div className="caption">i18n/uk.json</div>
            <pre className="cmd" style={{ margin: 0 }}><span>{EXAMPLE_JSON}</span></pre>
            <div className="caption" style={{ lineHeight: "17px" }}>{t("Then toolhub check (it lists what is still English) and toolhub publish with a new version. Code, INTEGRATION.md and the install prompt stay in English: Claude Code reads them.")}</div>
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn" onClick={onClose}>{t("Close")}</button></div>
        </Modal>
    );
}
