---
name: toolhub
description: Find, install and integrate team tools from ToolHub into the current playable (VFX, editors, cinematics, path editor…), or update the ones already installed. Use when the user asks for a tool/effect/editor that might already exist ("є щось для…", "додай з хабу", "постав лабу з ефектами …"), says /toolhub, or asks to update installed tools.
---

# ToolHub: find → install → integrate

The CLI is `toolhub` (`node ~/projects/tool-hub/cli/toolhub.mjs` if it is not linked).

## 1. Find

- `toolhub search <words>` (English words: ids, tags and summaries are in English), `toolhub list`.
- `toolhub info <id>` lists modules (a tool may come in parts: `vfx-lab` = core, lab, effect/*; `kit-editor` = the editor + adapter/* map effects). Tools never depend on each other: each one brings what it needs.
- Show the person at most three candidates with one line each and let them choose. If nothing fits,
  say so: it is a candidate for the request board, not something to invent here.

## 2. Install

- Run from the playable root. Always `--dry-run` first and show what lands where.
- Pick modules deliberately: only the effects asked for (`vfx-lab=firepit,sky`); the lab
  (`=lab,…`) only if they want to tune inside the project; `kit-editor=adapter/<id>` only if the
  playable has the kit editor or wants it. A spec copied from the hub's page is already chosen: use it as is.
- A VFX preset from the online lab (`/lab?…&preset=<n>`, or "preset #n"): `toolhub add vfx-lab=effect/<id> --preset <n>` — the preset's values go into the effect's JSON, marked divergent.
- Then `toolhub add <spec>…`. Report *skipped* files: they exist with other content, so never
  overwrite them; ask.

## 3. Integrate

- Read `.claude/rules/toolhub-<id>.md` (written by `add`) and `.toolhub/docs/<id>/INTEGRATION.md`
  in full before touching game code.
- Find the inputs it lists in *this* project (meshes by name in the loaded scene, textures, the game
  loop, existing controllers) and confirm anything ambiguous with the person.
- Write the integration in the project's own files. Do not edit tool files for game needs; a real
  bug fix there is fine. Afterwards suggest `toolhub push <file>` so it goes back to the tool.
- **Claude files the tool brings** (`.claude/rules/*`, `.claude/skills/*`, `.claude/agents/*` other
  than `toolhub-<id>.md`): they are installed as they are. Adapt the project around them: drop from
  `CLAUDE.md` what a new rule now covers, keep the project's stricter lines, and if the project
  already had a same-named skill or agent, compare and keep the adapted one (`toolhub diverge`).
- **Verify** when the request asks for it (the hub's install prompt does): the project's typecheck
  and build/export pass, the game starts without new console errors if a quick headless check is
  available. No screenshot loops. Report what was installed, what was adapted and where, and what to
  look at by hand.

## Update

`toolhub status` first. `toolhub update [id]`; files reported as conflict/local were changed in the
project: merge by hand (upstream: `~/.toolhub/registry/<id>/<version>/files/<path>`), then
`toolhub resolve <file>`. Read the tool's CHANGELOG in `.toolhub/docs/<id>/` for breaking steps.
