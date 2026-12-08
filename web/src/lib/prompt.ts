/**
 * The default way to install from the hub: a prompt for Claude Code, which installs with the CLI,
 * integrates by the tool's guide, adapts it to the playable (rules and skills included) and checks it.
 * Always English, whatever the UI language: it is read by Claude Code.
 */
/** `sets`: install settings that differ from the tool's defaults, as `<id>.<name>=<value>`. */
export function installPrompt(specs: string[], sets: string[] = []): string {
    const command = `toolhub add ${specs.join(" ")}${sets.map((s) => ` --set ${s}`).join("")}`;
    return (
        "Install from ToolHub into this playable: {list}.\n" +
        "1. Use the /toolhub skill. If the toolhub command is missing: git clone https://github.com/ka2nq1/tool-hub ~/projects/tool-hub && cd ~/projects/tool-hub && npm install && npm run link, then toolhub login.\n" +
        "2. `{command} --dry-run`, show me what lands where, then `{command}`. Never overwrite skipped files — ask.\n" +
        "3. Integrate each tool by .toolhub/docs/<id>/INTEGRATION.md: find what it needs in this project (meshes, textures, objects, the game loop, configs) and wire it in the project's own files.\n" +
        "4. If a tool brought Claude rules, skills or agents (.claude/rules, .claude/skills, .claude/agents), adapt the project to them: trim CLAUDE.md of what they now cover, keep the project's stricter lines, merge with same-named ones that already exist.\n" +
        "5. Check it yourself: typecheck and build pass, nothing else broke. Then tell me what was installed, what you adapted and where, and what to look at by hand."
    ).replace("{list}", specs.join(", ")).replaceAll("{command}", command);
}
