/**
 * The default way to install from the hub: a prompt for Claude Code, which installs with the CLI,
 * integrates by the tool's guide, adapts it to the playable (rules and skills included) and checks it.
 * Always English, whatever the UI language: it is read by Claude Code.
 */
/**
 * `sets`: install settings that differ from the tool's defaults, as `<id>.<name>=<value>`.
 * `presets`: online VFX lab presets — `--preset <n>` writes the tuned values into the effect's JSON.
 */
export function installCommand(specs: string[], sets: string[] = [], presets: number[] = []): string {
    return `toolhub add ${specs.join(" ")}${sets.map((s) => ` --set ${s}`).join("")}${presets.map((p) => ` --preset ${p}`).join("")}`;
}

export function installPrompt(specs: string[], sets: string[] = [], presets: number[] = []): string {
    const command = installCommand(specs, sets, presets);
    return (
        "Install from ToolHub into this playable: {list}.\n" +
        "1. Use the /toolhub skill. If the toolhub command is missing: git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm install && npm run link, then toolhub login.\n" +
        "2. `{command} --dry-run`, show me what lands where, then `{command}`. Never overwrite skipped files — ask.\n" +
        "3. Integrate each tool by .toolhub/docs/<id>/INTEGRATION.md: find what it needs in this project (meshes, textures, objects, the game loop, configs) and wire it in the project's own files.\n" +
        "4. If a tool brought Claude rules, skills or agents (.claude/rules, .claude/skills, .claude/agents), adapt the project to them: trim CLAUDE.md of what they now cover, keep the project's stricter lines, merge with same-named ones that already exist.\n" +
        "5. Check it yourself: typecheck and build pass, nothing else broke. Then tell me what was installed, what you adapted and where, and what to look at by hand."
    ).replace("{list}", specs.join(", ") + (presets.length ? ` with VFX preset${presets.length > 1 ? "s" : ""} ${presets.map((p) => `#${p}`).join(", ")} (tuned values go into the effect's JSON config, marked divergent)` : "")).replaceAll("{command}", command);
}

/** The default way to publish: one prompt that has Claude Code package the tool, build its demo with the author and publish it. */
export function publishPrompt(): string {
    return (
        "Publish my tool to ToolHub, our team's tool hub. The tool: <what it is and where its code lives — a folder, a playable's files, or this project>.\n" +
        "1. Use the /toolhub-new skill. If it is missing: git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub (or git pull there if it exists) && cd ~/projects/tool-hub && npm install && npm run link — that adds the toolhub command and the /toolhub and /toolhub-new skills. Then read ~/projects/tool-hub/skills/toolhub-new/SKILL.md and follow it (a skill linked mid-session is not loaded yet). Run toolhub login if toolhub whoami says you are not signed in.\n" +
        "2. Agree on the scope with me in one message: id, what goes into the tool and what stays game-specific. If it is already a ToolHub tool (has toolhub.json), this is a new version: bump it and write the CHANGELOG.\n" +
        "3. Package it: game-independent code in files/, README, description, INTEGRATION.md filled from the code.\n" +
        "4. Offer me a demo and build it yourself: ask me a few short questions first (what it should show, which knobs matter on the panel, camera and stand-in objects), then write demo/main.ts and take the previews with toolhub preview.\n" +
        "5. toolhub check until it is clean, then toolhub publish. Tell me the tool's link, what is in it and what to look at by hand."
    );
}
