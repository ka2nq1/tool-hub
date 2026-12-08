import { supabase } from "./supabase";
import type { Profile, Review, Tool, ToolVersion } from "./types";
import { compareVersions } from "./format";
import { t } from "./i18n";

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
    if (res.error) throw new Error(res.error.message);
    return res.data as T;
}

const TOOL_SELECT = "*, owner:profiles!tools_owner_id_fkey(id,name,avatar_url,email), versions:tool_versions(version,preview,size_kb,demo_url)";

type ToolRow = Tool & { versions: NonNullable<Tool["latest"]>[] };
const withLatest = (t: ToolRow): Tool => {
    const latest = t.versions.find((v) => v.version === t.latest_version)
        ?? [...t.versions].sort((a, b) => compareVersions(b.version, a.version))[0] ?? null;
    const { versions: _, ...rest } = t;
    return { ...rest, latest };
};

/** The whole catalog: a team's worth of tools filters and sorts faster in the browser than in round trips. */
export async function fetchTools(): Promise<Tool[]> {
    return must(await supabase.from("tools").select(TOOL_SELECT)).map((t) => withLatest(t as ToolRow));
}

export async function fetchTool(id: string): Promise<Tool | null> {
    const row = must(await supabase.from("tools").select(TOOL_SELECT).eq("id", id).maybeSingle());
    return row ? withLatest(row as ToolRow) : null;
}

export async function fetchVersions(id: string): Promise<ToolVersion[]> {
    const rows = must(await supabase.from("tool_versions").select("*").eq("tool_id", id));
    return (rows as ToolVersion[]).sort((a, b) => compareVersions(b.version, a.version));
}

export async function fetchMyProfile(): Promise<Profile | null> {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    return must(await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle()) as Profile | null;
}

export async function fetchMaintainers(id: string) {
    return must(await supabase.from("tool_maintainers").select("user_id, profile:profiles!tool_maintainers_user_id_fkey(id,name,email,avatar_url)").eq("tool_id", id)) as unknown as
        { user_id: string; profile: Pick<Profile, "id" | "name" | "email" | "avatar_url"> }[];
}

export async function addMaintainer(tool: string, email: string) {
    const profile = must(await supabase.from("profiles").select("id").eq("email", email.trim().toLowerCase()).maybeSingle()) as { id: string } | null;
    if (!profile) throw new Error(`${email} has not signed in to ToolHub yet`);
    must(await supabase.from("tool_maintainers").insert({ tool_id: tool, user_id: profile.id }));
}

export async function removeMaintainer(tool: string, user: string) {
    must(await supabase.from("tool_maintainers").delete().eq("tool_id", tool).eq("user_id", user));
}

export async function canPublish(tool: string): Promise<boolean> {
    return must(await supabase.rpc("can_publish", { tool })) as boolean;
}

export async function updateTool(id: string, patch: Partial<Pick<Tool, "status" | "verified">>) {
    must(await supabase.from("tools").update(patch).eq("id", id));
}

export async function myLikes(): Promise<Set<string>> {
    const { data: { user } } = await supabase.auth.getUser();
    const rows = must(await supabase.from("likes").select("tool_id").eq("user_id", user!.id)) as { tool_id: string }[];
    return new Set(rows.map((r) => r.tool_id));
}

export async function setLike(tool: string, on: boolean) {
    if (on) must(await supabase.from("likes").insert({ tool_id: tool }));
    else {
        const { data: { user } } = await supabase.auth.getUser();
        must(await supabase.from("likes").delete().eq("tool_id", tool).eq("user_id", user!.id));
    }
}

export async function fetchReviews(tool: string): Promise<Review[]> {
    return must(await supabase.from("reviews").select("*, user:profiles!reviews_user_id_fkey(name,avatar_url)").eq("tool_id", tool).order("created_at", { ascending: false })) as Review[];
}

export async function saveReview(tool: string, version: string, body: string, existing?: number) {
    if (existing) must(await supabase.from("reviews").update({ body, version }).eq("id", existing));
    else must(await supabase.from("reviews").insert({ tool_id: tool, version, body }));
}

export async function replyToReview(review: number, reply: string) {
    must(await supabase.rpc("reply_to_review", { review, reply }));
}

export async function fetchInstalls(tool: string) {
    return must(await supabase.from("installs").select("project, version, created_at, user:profiles!installs_user_id_fkey(name)").eq("tool_id", tool).order("created_at", { ascending: false }).limit(500)) as unknown as
        { project: string; version: string; created_at: string; user: { name: string } }[];
}

export async function createPack(specs: string[]): Promise<string> {
    const row = must(await supabase.from("packs").insert({ specs }).select("id").single()) as { id: string };
    return row.id;
}

export async function fetchPack(id: string): Promise<string[] | null> {
    const row = must(await supabase.from("packs").select("specs").eq("id", id).maybeSingle()) as { specs: string[] } | null;
    return row?.specs ?? null;
}

export async function sendFeedback(kind: string, body: string) {
    must(await supabase.from("platform_feedback").insert({ kind, body, page: location.pathname }));
}

export interface FeedbackRow {
    id: number; kind: "bug" | "idea" | "other"; body: string; page: string | null; status: "new" | "seen" | "done"; created_at: string;
    user: { name: string | null; email: string; avatar_url: string | null } | null;
}

export async function fetchFeedback(): Promise<FeedbackRow[]> {
    return must(await supabase.from("platform_feedback").select("*, user:profiles!platform_feedback_user_id_fkey(name,email,avatar_url)").order("created_at", { ascending: false })) as FeedbackRow[];
}

export async function countNewFeedback(): Promise<number> {
    const { count } = await supabase.from("platform_feedback").select("id", { count: "exact", head: true }).eq("status", "new");
    return count ?? 0;
}

export async function setFeedbackStatus(id: number, status: FeedbackRow["status"]) {
    must(await supabase.from("platform_feedback").update({ status }).eq("id", id));
}

// ─── Requests board ───

export type RequestStatus = "open" | "taken" | "done" | "rejected";
export interface RequestRow {
    id: number; title: string; body: string; status: RequestStatus; votes_count: number; created_at: string;
    author_id: string; taken_by: string | null; tool_id: string | null;
    author: { name: string | null; avatar_url: string | null } | null;
    taker: { name: string | null; avatar_url: string | null } | null;
    comments: { count: number }[];
}
export interface RequestComment { id: number; body: string; created_at: string; user_id: string; user: { name: string | null; avatar_url: string | null } | null }

const REQUEST_SELECT = "*, author:profiles!requests_author_id_fkey(name,avatar_url), taker:profiles!requests_taken_by_fkey(name,avatar_url), comments:request_comments(count)";

export async function fetchRequests(): Promise<RequestRow[]> {
    return must(await supabase.from("requests").select(REQUEST_SELECT)) as RequestRow[];
}

export async function fetchRequest(id: number): Promise<RequestRow | null> {
    return must(await supabase.from("requests").select(REQUEST_SELECT).eq("id", id).maybeSingle()) as RequestRow | null;
}

export async function myVotes(): Promise<Set<number>> {
    const { data: { user } } = await supabase.auth.getUser();
    const rows = must(await supabase.from("request_votes").select("request_id").eq("user_id", user!.id)) as { request_id: number }[];
    return new Set(rows.map((r) => r.request_id));
}

export async function setVote(request: number, on: boolean) {
    if (on) must(await supabase.from("request_votes").insert({ request_id: request }));
    else {
        const { data: { user } } = await supabase.auth.getUser();
        must(await supabase.from("request_votes").delete().eq("request_id", request).eq("user_id", user!.id));
    }
}

export async function createRequest(title: string, body: string): Promise<number> {
    const row = must(await supabase.from("requests").insert({ title, body }).select("id").single()) as { id: number };
    await setVote(row.id, true); // the author wants it too
    return row.id;
}

export async function setRequestStatus(request: number, next: RequestStatus | "open", tool?: string | null) {
    must(await supabase.rpc("set_request_status", { request, next, tool: tool ?? null }));
}

export async function fetchComments(request: number): Promise<RequestComment[]> {
    return must(await supabase.from("request_comments").select("*, user:profiles!request_comments_user_id_fkey(name,avatar_url)").eq("request_id", request).order("created_at")) as RequestComment[];
}

export async function addComment(request: number, body: string) {
    must(await supabase.from("request_comments").insert({ request_id: request, body }));
}

export async function saveOnboarding(onboarding: Record<string, unknown>) {
    const { data: { user } } = await supabase.auth.getUser();
    must(await supabase.from("profiles").update({ onboarding }).eq("id", user!.id));
}

/* ─── Deleting a tool (owner or admin; the database checks) ─── */

async function listFiles(bucket: string, prefix: string): Promise<string[]> {
    const out: string[] = [];
    for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit: 1000, offset });
        if (error) throw new Error(error.message);
        for (const e of data) {
            const path = `${prefix}/${e.name}`;
            if (e.id === null) out.push(...(await listFiles(bucket, path))); // a folder
            else out.push(path);
        }
        if (data.length < 1000) return out;
    }
}

/** Files first (the storage rule asks the tools row who the owner is), then the row; the rest cascades. */
export async function deleteTool(id: string) {
    for (const bucket of ["packages", "previews", "demos"]) {
        const paths = await listFiles(bucket, id);
        for (let i = 0; i < paths.length; i += 100) {
            const { error } = await supabase.storage.from(bucket).remove(paths.slice(i, i + 100));
            if (error) throw new Error(error.message);
        }
    }
    const rows = must(await supabase.from("tools").delete().eq("id", id).select("id"));
    if (!rows.length) throw new Error(t("Only the owner or an admin can delete a tool"));
    // Takes its demos off GitHub Pages now; if this fails, the scheduled run does it later.
    supabase.functions.invoke("deploy-demos").catch(() => {});
}


// ─── Online VFX lab ─────────────────────────────────────────────────────────────

export interface VfxPreset {
    id: number; effect: string; name: string; config: Record<string, unknown>; public: boolean; version: string | null; thumb: string | null;
    author_id: string; created_at: string; updated_at: string;
    author: { name: string | null; avatar_url: string | null } | null;
}

export async function fetchPresets(effect: string): Promise<VfxPreset[]> {
    return must(await supabase.from("vfx_presets").select("*, author:profiles!vfx_presets_author_id_fkey(name,avatar_url)").eq("effect", effect).order("updated_at", { ascending: false })) as VfxPreset[];
}

export async function fetchPreset(id: number): Promise<VfxPreset | null> {
    return must(await supabase.from("vfx_presets").select("*, author:profiles!vfx_presets_author_id_fkey(name,avatar_url)").eq("id", id).maybeSingle()) as VfxPreset | null;
}

/** Saves over the author's preset with the same effect and name. */
export async function savePreset(p: { effect: string; name: string; config: unknown; public: boolean; version: string | null; thumb: string | null }): Promise<number> {
    const { data: { user } } = await supabase.auth.getUser();
    const row = must(await supabase.from("vfx_presets")
        .upsert({ ...p, author_id: user!.id, updated_at: new Date().toISOString() }, { onConflict: "effect,name,author_id" })
        .select("id").single()) as { id: number };
    return row.id;
}

export async function deletePreset(id: number) {
    must(await supabase.from("vfx_presets").delete().eq("id", id));
}

// ─── Profile ────────────────────────────────────────────────────────────────────

const AVATARS = "avatars";

/** A square 256px WebP of the picture's centre, so any photo works and stays small. */
async function squareAvatar(file: File, crop: { x: number; y: number; zoom: number }): Promise<Blob> {
    const img = await createImageBitmap(file);
    const side = Math.min(img.width, img.height) / crop.zoom;
    const sx = Math.max(0, Math.min(img.width - side, (img.width - side) * crop.x));
    const sy = Math.max(0, Math.min(img.height - side, (img.height - side) * crop.y));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    canvas.getContext("2d")!.drawImage(img, sx, sy, side, side, 0, 0, 256, 256);
    return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("could not encode the picture"))), "image/webp", 0.9));
}

/** Uploads a new avatar (removing the old ones) and returns its public URL. */
export async function uploadAvatar(file: File, crop: { x: number; y: number; zoom: number }): Promise<string> {
    const { data: { user } } = await supabase.auth.getUser();
    const blob = await squareAvatar(file, crop);
    const path = `${user!.id}/${Date.now()}.webp`;
    const { error } = await supabase.storage.from(AVATARS).upload(path, blob, { contentType: "image/webp" });
    if (error) throw new Error(error.message);
    await removeOldAvatars(path);
    return supabase.storage.from(AVATARS).getPublicUrl(path).data.publicUrl;
}

/** Everything in the user's avatar folder except `keep`. */
export async function removeOldAvatars(keep: string | null = null) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.storage.from(AVATARS).list(user!.id, { limit: 100 });
    const old = (data ?? []).map((f) => `${user!.id}/${f.name}`).filter((p) => p !== keep);
    if (old.length) await supabase.storage.from(AVATARS).remove(old);
}

/** The picture from the Google account, if there is one. */
export async function googleAvatar(): Promise<string | null> {
    const { data: { user } } = await supabase.auth.getUser();
    const meta = user?.user_metadata ?? {};
    return (meta.avatar_url as string | undefined) ?? (meta.picture as string | undefined) ?? null;
}

export async function updateProfile(patch: { name?: string | null; avatar_url?: string | null }): Promise<Profile> {
    const { data: { user } } = await supabase.auth.getUser();
    return must(await supabase.from("profiles").update(patch).eq("id", user!.id).select("*").single()) as Profile;
}
