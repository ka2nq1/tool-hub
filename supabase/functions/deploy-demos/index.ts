/**
 * Starts .github/workflows/demos.yml right away, so a demo published (or a tool deleted) reaches
 * GitHub Pages in a couple of minutes instead of waiting for the cron, which GitHub may delay or skip.
 * The GitHub token stays here; `toolhub publish` and the catalog call this with the user's session
 * (verify_jwt is on, so only signed-in users can).
 *
 * Secrets (supabase secrets set …):
 *   GITHUB_TOKEN  fine-grained token for the repo, permission "Actions: Read and write"
 *   GITHUB_REPO   owner/name, default ka2nq1/tool-hub
 *
 * Deploy: supabase functions deploy deploy-demos
 */

const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    const token = Deno.env.get("GITHUB_TOKEN");
    if (!token) return new Response("GITHUB_TOKEN is not set", { status: 500, headers: cors });
    const repo = Deno.env.get("GITHUB_REPO") ?? "ka2nq1/tool-hub";
    const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/demos.yml/dispatches`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "toolhub-deploy-demos",
        },
        body: JSON.stringify({ ref: "main" }),
    });
    if (!res.ok) return new Response(`GitHub: ${res.status} ${await res.text()}`, { status: 502, headers: cors });
    return new Response("started", { headers: cors });
});
