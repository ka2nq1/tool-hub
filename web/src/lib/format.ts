export function ago(iso: string): string {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
    if (s < 86400 * 30) return `${Math.floor(s / 86400 / 7)}w ago`;
    return new Date(iso).toLocaleDateString();
}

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
