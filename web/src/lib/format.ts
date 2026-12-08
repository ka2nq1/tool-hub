import { lang, t } from "./i18n";

export function ago(iso: string): string {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return t("just now");
    const rtf = new Intl.RelativeTimeFormat(lang(), { numeric: "auto", style: "short" });
    if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
    if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
    if (s < 86400 * 7) return rtf.format(-Math.floor(s / 86400), "day");
    if (s < 86400 * 30) return rtf.format(-Math.floor(s / 86400 / 7), "week");
    return new Date(iso).toLocaleDateString(lang() === "uk" ? "uk-UA" : "en-GB");
}

/** English keys; shown through t(). */
export const KIND_LABEL: Record<string, string> = { runtime: "Runtime", editor: "Editor", build: "Build", skill: "Claude skill", mixed: "Mixed" };

export const KIND_TIP: Record<string, string> = {
    runtime: "Runtime — ships inside the playable's build.",
    editor: "Editor — dev-only, stripped from the build.",
    build: "Build — scripts for building and checking a playable.",
    skill: "Claude skill — instructions for Claude Code only, no game code.",
    mixed: "Mixed — a runtime part that ships plus dev-only tools.",
};

export function compareVersions(a: string, b: string): number {
    const pa = a.split(/[.-]/).map(Number), pb = b.split(/[.-]/).map(Number);
    for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
    return 0;
}

export const initials = (name?: string | null) => (name ?? "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
