import type { Note } from './store'

const now = Date.now()

const welcome = `# Welcome to Liquid Notes

A small markdown vault written **in glass**. Notes live in this browser; the chrome around them is the Liquid Glass kit — real refraction drawn in WebGL, not a CSS blur.

## What you can do

- Write in **Write** and read in **Read**, switched above the note.
- Press **New note** in the top bar for a blank page.
- Search the vault from the sidebar — it knows every note by title and by body.
- Link notes with [[Markdown playground|a wiki link]]: clicking it opens that note.
- Open **More** for rename, duplicate, delete, import, export and reading settings.

## Markdown that works here

Headings, **bold**, *italic*, ~~strikethrough~~, \`inline code\`, [links](https://www.markdownguide.org), quotes, lists, task lists, tables and fenced code. The reading view renders all of it. The editor hides the punctuation you are not editing, the way Obsidian's live preview does.

> A note is a small, quiet place. Keep it close.

## Keyboard

| Keys | Action |
| --- | --- |
| \`Ctrl/Cmd + N\` | New note |
| \`Ctrl/Cmd + E\` | Write / Read |
| \`Ctrl/Cmd + B\` | Bold |
| \`Ctrl/Cmd + I\` | Italic |
| \`Ctrl/Cmd + S\` | Save now (autosave is already on) |

## Where the glass comes from

Each control bends what is painted behind it. The panels stay plain so the controls have something calm to sit in front of. The scene behind this window is a handful of soft radial gradients — the only kind of paint the glass can actually see through.

Start typing anywhere. Nothing needs saving.`

const playground = `# Markdown playground

## Text

**Bold**, *italic*, ~~strike~~, \`code\`, [an external link](https://example.com), and a [[Welcome to Liquid Notes|link home]].

## Lists

- First item
- Second item
  - A nested thought
- [x] A finished task
- [ ] A task still open

1. Ordered
2. Steps

## Quote

> The glass bends what is behind it. The text sits in front.

## Code

\`\`\`ts
type Note = { id: string; title: string; content: string }

export const words = (text: string): number =>
  text.trim().split(/\\s+/).filter(Boolean).length
\`\`\`

## Table

| Part | Material |
| --- | --- |
| Controls | tinted and clear glass |
| Panels | plain, translucent |
| Scene | radial gradients |

## Divider

---

That is the whole syntax this vault needs.`

const design = `# Glass on the controls, plain panels

The kit has one architectural rule: **glass belongs to the controls, panels stay plain**. A sidebar is a panel. A toolbar is glass.

## One height per row

Every row of controls is either 40 or 48 px tall, and every control in the row takes the size that gives it that height. Tabs, buttons and a button group at \`md\` are 40. A row that holds a search or a select is 48.

## Clear glass needs something to bend

Clear glass samples what is painted behind it — background colours, gradients, images and text — and refracts it. Over a flat, empty panel it reads as a grey pill. So the page behind this glass is a soft field of colour rather than a solid dark surface.

> It cannot see shadows, pseudo-elements, conic gradients or CSS filters. That is why the scene is built from radial gradients only.

## Panels stay quiet

The editor and the note list are plain translucent panels. The glass sits on top of them, in the toolbar and in the buttons, where it can catch the scene behind the window.

## A note on restraint

One main action per screen. The droplet in the top-right is the only Action button here. Everything else is a quiet button, a tab, or a menu item.`

export const SEED_NOTES: Note[] = [
  { id: 'seed-welcome', title: 'Welcome to Liquid Notes', content: welcome, createdAt: now - 3_600_000, updatedAt: now - 60_000 },
  { id: 'seed-playground', title: 'Markdown playground', content: playground, createdAt: now - 7_200_000, updatedAt: now - 1_800_000 },
  { id: 'seed-design', title: 'Glass on the controls', content: design, createdAt: now - 86_400_000, updatedAt: now - 7_200_000 },
]
