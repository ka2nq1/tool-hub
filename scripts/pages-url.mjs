/** The catalog's real address: Cloudflare adds a suffix when <project>.pages.dev is taken. */
export async function pagesUrl(env) {
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/pages/projects/${env.CLOUDFLARE_PAGES_PROJECT}`, {
        headers: { Authorization: `Bearer ${env.CLOUDFLARE_API_TOKEN}` },
    });
    const data = await res.json();
    if (!res.ok || !data.result?.subdomain) return `https://${env.CLOUDFLARE_PAGES_PROJECT}.pages.dev`; // not created yet
    return `https://${data.result.subdomain}`;
}
