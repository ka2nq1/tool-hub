import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
export const supabase = createClient(SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, {
    auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
});

export const ALLOWED_DOMAIN = "hitplay.games";

export function signIn() {
    return supabase.auth.signInWithOAuth({
        provider: "google",
        // hd = the Google account picker shows only company accounts; the database refuses others anyway.
        options: { redirectTo: location.origin + location.pathname, queryParams: { hd: ALLOWED_DOMAIN, prompt: "select_account" } },
    });
}

export const previewUrl = (tool: string, version: string, file: string) =>
    `${SUPABASE_URL}/storage/v1/object/public/previews/${tool}/${version}/${file}`;
