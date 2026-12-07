export type Kind = "runtime" | "editor" | "build" | "skill" | "mixed";
export type Status = "experimental" | "stable" | "deprecated";

export interface Profile { id: string; email: string; name: string | null; avatar_url: string | null; role: "user" | "admin"; onboarding: Record<string, unknown> }

export interface ModuleInfo { summary?: string; group?: string; default?: boolean; requires: string[]; auto: string[]; files: string[]; scaffold: string[] }

/** The resolved manifest `toolhub pack` writes (cli/lib/pack.mjs). */
export interface Manifest {
    id: string; name: string; version: string; summary: string; kind: Kind;
    tags?: string[]; compat?: Record<string, string>; requires?: string[]; suggests?: string[]; next?: string[];
    shortFamily?: string; modules: Record<string, ModuleInfo>;
    docs: { readme?: string; integration?: string; changelog?: string; extra?: string[] };
}

export interface ToolVersion {
    tool_id: string; version: string; manifest: Manifest; readme: string | null; integration: string | null; changelog: string | null;
    file_count: number; size_kb: number | null; preview: string[]; demo_url: string | null; published_by: string; created_at: string;
}

export interface Tool {
    id: string; name: string; summary: string; kind: Kind; tags: string[]; status: Status; verified: boolean;
    owner_id: string; latest_version: string | null; likes_count: number; reviews_count: number; rating_avg: number | null;
    downloads_count: number; created_at: string; updated_at: string;
    owner?: Pick<Profile, "id" | "name" | "avatar_url" | "email">;
    latest?: Pick<ToolVersion, "version" | "preview" | "size_kb" | "demo_url"> | null;
}

export interface Review {
    id: number; tool_id: string; version: string; user_id: string; rating: number; body: string;
    author_reply: string | null; reply_by: string | null; replied_at: string | null; created_at: string;
    user?: Pick<Profile, "name" | "avatar_url">;
}
