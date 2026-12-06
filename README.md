# Liquid Notes

An Obsidian-style markdown vault that lives in your browser, wrapped in real liquid glass — the chrome around the notes is the [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) kit, drawn in WebGL2 with refraction and dispersion rather than a CSS blur.

**Live:** <https://toys.macroying.cn/notes/>

![Liquid Notes](preview.png)

## What it does

- **Light & dark** — a black-and-white interface with a light theme, a dark theme, or follow the system; the glass chrome follows the theme too.
- **English / 中文** — switch the interface language in Settings → General (or leave it on System).
- **Settings** — a settings pane covering interface language, theme, default view, note sorting, editor font, page width, text size, line numbers, spellcheck, delete confirmation, backup export, markdown import and clearing the vault.
- **Notes vault** — create, rename, duplicate, delete, and switch notes; every note autosaves to `localStorage` (key `liquid-notes.vault.v2`).
- **Obsidian live preview** — CodeMirror 6 with a custom extension: headings, bold/italic/strikethrough/inline code, links, quotes, bullets, task checkboxes, horizontal rules and wiki links render in place; punctuation appears only on the line you are editing or when the editor has focus.
- **Reading view** — GFM rendered with `marked`, sanitized with DOMPurify, with a copy button on every code block.
- **Wiki links** — `[[Note title]]` or `[[Title|label]]`; clicking opens the target note (creating it if it does not exist yet).
- **Vault search** — glass search field over titles and body text; jumping to a hit opens that note.
- **Outline & backlinks** — inspector panel lists headings (click to scroll) and notes that link to the current one.
- **Import / export** — import `.md` files, export the active note as a `.md` download.
- **Keyboard** — `Mod+N` new note, `Mod+E` toggle reading view, `Mod+B` / `Mod+I` bold / italic, `Mod+S` toast confirmation.
- **Responsive** — sidebar becomes a drawer on phones, inspector appears on wide screens; touch-friendly toolbar.
- **Minimal shell** — monochrome panels and hairline borders, glass only on the controls.

## Stack

React 19 + TypeScript + Vite 8 + Tailwind CSS 4, CodeMirror 6 (`@codemirror/lang-markdown` GFM parser, `@lezer/markdown`), `marked` + `dompurify`, Liquid Glass UI components (`@ui-sdk/react` beta) installed verbatim from the kit's registry.

## Development

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # type-check, build, and pack ./deploy for hosting
```

Settings live in `localStorage` under `liquid-notes.settings.v2`.

## Deployment

Hosted on [热铁盒网页托管 (Retinbox)](https://docs.retiehe.com/host/) at `toys.macroying.cn/notes/`.
`rth-host.json` points the auto-deploy CLI at site `toys.macroying.cn`, runs the `build` script, and uploads `deploy/` as the site root:

```bash
npm run deploy     # needs RTH_API_KEY in the environment
```

`deploy/` contains a small redirect at `/` and the app under `/notes/` (Vite `base: '/notes/'`). Pushing to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which uses the repository secret `RTH_API_KEY`.

## Notes

- Glass needs WebGL2; where it is unavailable the buttons fall back to CSS, while the switch and slider (pure shader controls) stay blank — that is a kit limitation, not a bug in the notes app.
- Everything is client-side: no accounts, no server, no data leaves the browser.

## Credits

- [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) by Bilal Gürsen — the component kitchen, installed as-is under `src/components/liquid-glass/`.
- [CodeMirror](https://codemirror.net/) and the Lezer markdown grammar.
- [marked](https://marked.js.org/) and [DOMPurify](https://github.com/cure53/DOMPurify).

MIT — see [LICENSE](LICENSE).
