# VisBug2 design skills

Two agent skills for HTML prototype design and in-page visual refinement.

## Skills

- `prototype-ui-design/` — generate an HTML/CSS prototype and its localized VisBug2 capability sheet.
- `visbug2-workbench/` — inject the bundled VisBug2 runtime, expose localized sidebar actions, accept programmatic edits, and return structured change records.

## Shared reference

- `references/capabilities.md` — canonical capability catalog and zh-CN/en labels.
- `references/sidebar-behavior.md` — canonical sidebar layout, collapse/expand states, drag behavior, and selection isolation.

## Runtime assets

`visbug2-workbench/assets/` contains the bundled VisBug2 runtime, chunks, and tutorial GIFs. The adapter resolves them through `import.meta.url`; no network resource is required. Serve the workspace over local HTTP before opening a prototype.
