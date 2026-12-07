# __NAME__ — integrating into a playable

Claude Code reads this file when it integrates the tool (ToolHub copies it to
`.toolhub/docs/__ID__/`). Write it for someone who knows the playable but not the tool. Keep the
headings; delete what does not apply.

## What it is and when to use it

TODO: one paragraph. Also when *not* to use it.

## What lands where

| Path in the playable | Ships? | What |
| --- | --- | --- |
| `src/tools/__ID__/` | yes | TODO |

## Inputs — what to connect from the project

TODO: every mesh, texture, config or game object it needs, and how to find it in a typical
playable (by name in the loaded glTF, from the atlas, from the game's controller…).

| Input | Type | Where it usually comes from |
| --- | --- | --- |
| TODO | `Object3D` | TODO |

## Hooking it up

TODO: where to create it (after the scene is loaded?), where `update(dt)` goes in the game loop,
when to `dispose()`. Show the two or three lines.

## Parameters

TODO: what is worth tuning, sensible ranges, which values are per game.

## Typical mistakes

- TODO

## Done when

- [ ] TODO: what to look at to know it works
