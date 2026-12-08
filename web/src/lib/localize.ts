import { lang } from "./i18n";
import type { Manifest, Tool, ToolI18n } from "./types";

/** The tool's name, summary and short description in the UI language, falling back to English. */
export function toolText(tool: Tool, manifest?: Manifest) {
    const l = lang();
    const tr = l === "en" ? undefined : { ...tool.i18n?.[l], ...manifest?.i18n?.[l] };
    const description = manifest ? manifest.description : tool.description;
    return { name: tr?.name || tool.name, summary: tr?.summary || tool.summary, description: tr?.description || description || null };
}

/** Translations for module texts and the README of one version, in the UI language (none for English). */
export const versionI18n = (manifest?: Manifest): ToolI18n | undefined => (lang() === "en" ? undefined : manifest?.i18n?.[lang()]);

/** Ukrainian is the one translation the hub asks for; English is every tool's base. */
export const isLocalized = (tool: Tool, manifest?: Manifest) => !!(tool.i18n?.uk || manifest?.i18n?.uk);
