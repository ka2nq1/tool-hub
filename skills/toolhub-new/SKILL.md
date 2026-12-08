---
name: toolhub-new
description: Turn code into a ToolHub tool — scaffold it with the template, move the code into files/, write INTEGRATION.md for Claude Code, build the demo on the demo shell, check and pack. Use when the user wants to add/publish a new tool to ToolHub, extract something from a playable into a reusable tool, or says /toolhub-new.
---

# New ToolHub tool

Follow `~/projects/tool-hub/docs/adding-a-tool.md`; manifest spec: `docs/manifest.md`.

1. **Agree on scope** in one message: id (kebab-case), what goes in, what stays game-specific,
   kind (runtime/editor/build/skill/mixed), whether it needs modules. Where the source lives
   (a playable's files) and where the tool folder will be (ask; default `~/projects/tools/<id>`).
2. `toolhub create <id> --dir <parent>`, then move the code into `files/` at its playable path.
   Make it game-independent: no game classes, globals or asset paths. Everything the game must
   supply becomes an option or a host interface. List what you had to cut loose.
3. **INTEGRATION.md**: fill every section from the code you just moved, especially *Inputs* (what
   to find in a project and how) and *Hooking it up* (the exact lines). The manifest's `next`: the
   1–3 line version. Replace every TODO in the manifest and README. Add `description` (a few sentences for the tool page)
   and, if the author wants Ukrainian in the hub, `i18n/uk.json` (+ `i18n/README.uk.md`) — docs/manifest.md → «Опис і локалізація».
4. **Demo** in `demo/main.ts` with `defineDemo`: the tool as a playable uses it, with the knobs that
   matter on the panel, imported from `../files/…`. Placeholder geometry instead of game assets.
   Never edit `demo/shell.ts`.
5. `toolhub check` and fix everything it reports. Previews (`demo/preview/cover.webp`, `loop.webm`)
   are the person's to capture: tell them how (`npm run demo`, `?embed=1`).
6. Ask before `npm install`, running the demo or `toolhub pack --demo`.
