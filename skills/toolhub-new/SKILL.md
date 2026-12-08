---
name: toolhub-new
description: Turn code into a ToolHub tool and publish it — scaffold it with the template, move the code into files/, write INTEGRATION.md for Claude Code, build the demo with the author on the demo shell, shoot previews, check and publish. Also publishes a new version of an existing tool. Use when the user wants to add/publish a tool to ToolHub, extract something from a playable into a reusable tool, or says /toolhub-new.
---

# New ToolHub tool → published

Follow `~/projects/tool-hub/docs/adding-a-tool.md`; manifest spec: `docs/manifest.md`.
The CLI is `toolhub` (`node ~/projects/tool-hub/cli/toolhub.mjs` if it is not linked). If the repo
is missing: `git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm install && npm run link`.
`toolhub whoami` → if not signed in, `toolhub login` (Google in the browser, @hitplay.games).

The person asked to publish: that request is the go-ahead for the whole flow below (npm install,
running the demo, `toolhub preview`, `toolhub publish`). Stop to ask only where a step says so.

1. **Agree on scope** in one message: id (kebab-case), what goes in, what stays game-specific,
   kind (runtime/editor/build/skill/mixed), whether it needs modules. Where the source lives
   (a playable's files) and where the tool folder will be (default `~/projects/tools/<id>`).
   Already a tool (has `toolhub.json`)? Then this is a new version: bump `version`, write the
   `CHANGELOG.md` entry (breaking → say what playables must do, bump major/minor), skip to step 4
   if the demo exists, and update only what changed.
2. `toolhub create <id> --dir <parent>`, `npm install`, then move the code into `files/` at its
   playable path. Make it game-independent: no game classes, globals or asset paths. Everything the
   game must supply becomes an option or a host interface. List what you had to cut loose.
3. **INTEGRATION.md**: fill every section from the code you just moved, especially *Inputs* (what
   to find in a project and how) and *Hooking it up* (the exact lines). The manifest's `next`: the
   1–3 line version. Replace every TODO in the manifest and README. Add `description` (a few sentences for the tool page)
   and, if the author wants Ukrainian in the hub, `i18n/uk.json` (+ `i18n/README.uk.md`) — docs/manifest.md → «Опис і локалізація».
4. **Demo** — offer it and build it yourself. First ask the author a few short questions in one
   message (with your suggested answers, so they can just agree): what the demo should show, which
   knobs belong on the panel, the camera and stand-in objects. Then write `demo/main.ts` with
   `defineDemo`: the tool as a playable uses it, imported from `../files/…`. Placeholder geometry
   instead of game assets; demo-only assets go to `demo/assets/`. Never edit `demo/shell.ts`.
   Run `npm run demo` and let the author look; adjust once on their notes.
5. **Previews**: `toolhub preview` (needs Chrome and `npm install` in `~/projects/tool-hub`).
   If it cannot run, tell the author how to capture `demo/preview/cover.webp` and `loop.webm` by hand.
6. `toolhub check` and fix everything it reports, then `toolhub publish`. A version is published
   once: if it already exists, bump it. Report the tool's page in the hub, what is in it, and what
   to look at by hand (the demo appears in ~2 minutes).
