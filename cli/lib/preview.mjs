/**
 * `toolhub preview` — builds the demo, opens it in Chrome with ?embed=1 and writes the catalog
 * card's pictures into the tool's preview folder: cover.jpg (960×600) and loop.webm (~4 s).
 * Needs Google Chrome and playwright-core (installed with tool-hub: `npm install` in its root).
 */

import { createReadStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { loadSource } from "./manifest.mjs";
import { buildDemo } from "./pack.mjs";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
const SIZE = { width: 960, height: 600 };

function serve(dir) {
    return new Promise((done) => {
        const server = createServer((req, res) => {
            const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
            let file = join(dir, path);
            if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
            if (!file.startsWith(dir) || !existsSync(file)) return res.writeHead(404).end();
            res.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream" });
            createReadStream(file).pipe(res);
        });
        server.listen(0, "127.0.0.1", () => done(server));
    });
}

export async function preview(dir, { seconds = 4, wait = 2500 } = {}) {
    const { root, manifest: m } = loadSource(dir);
    if (!m.demo) throw new Error("the tool has no demo — make demo/ first (docs/adding-a-tool.md)");
    let chromium;
    try { ({ chromium } = await import("playwright-core")); } catch {
        throw new Error("playwright-core is missing — run `npm install` in ~/projects/tool-hub");
    }
    const out = resolve(root, m.preview);
    mkdirSync(out, { recursive: true });
    const server = await serve(buildDemo(root, m));
    const url = `http://127.0.0.1:${server.address().port}/index.html?embed=1`;
    const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });
    try {
        const shot = await browser.newPage({ viewport: SIZE });
        await shot.goto(url);
        await shot.waitForTimeout(wait);
        await shot.screenshot({ path: join(out, "cover.jpg"), type: "jpeg", quality: 82 });
        await shot.close();
        for (const old of ["cover.webp", "cover.png"]) rmSync(join(out, old), { force: true });

        // Playwright records from the moment the page opens; the warm cache keeps the black start short.
        const videoDir = join(out, ".video");
        const context = await browser.newContext({ viewport: SIZE, recordVideo: { dir: videoDir, size: SIZE } });
        const page = await context.newPage();
        await page.goto(url);
        await page.waitForTimeout(seconds * 1000 + 600);
        await context.close();
        const [video] = readdirSync(videoDir);
        renameSync(join(videoDir, video), join(out, "loop.webm"));
        rmSync(videoDir, { recursive: true, force: true });
    } finally {
        await browser.close();
        server.close();
    }
    const kb = (f) => Math.round(statSync(join(out, f)).size / 1024);
    console.log(`preview → ${out}: cover.jpg ${kb("cover.jpg")} KB, loop.webm ${kb("loop.webm")} KB`);
}
