#!/bin/sh
# Links ToolHub's Claude Code skills into ~/.claude/skills (same as playable-kit's scripts/link.sh).
set -e
HUB="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$HOME/.claude/skills"
for dir in "$HUB"/skills/*/; do
    name="$(basename "$dir")"
    ln -sfn "$dir" "$HOME/.claude/skills/$name"
    echo "linked $name"
done
