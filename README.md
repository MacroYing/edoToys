# edoToys

Small client-side toys, hosted as static pages on [热铁盒 (Retinbox)](https://docs.retiehe.com/host/):

| Toy | Path | What it is |
| --- | --- | --- |
| **True North via Rail** | [/truenorth/](https://toys.macroying.cn/truenorth/) | An interactive Material You field guide shaped around a hand-drawn Canadian railway map. |
| **DSData** | [/dsdata/](https://toys.macroying.cn/dsdata/) | Read a DeepSeek official export `.zip`: chat replay, search, and visual statistics. |
| **Liquid Notes** | [/notes/](https://toys.macroying.cn/notes/) | Obsidian-style markdown vault wrapped in real liquid glass. |

Everything runs in the browser. No accounts, no servers, no data leaves the device.

---

## True North via Rail

**Live:** <https://toys.macroying.cn/truenorth/>

A Material You field guide that keeps the composition of MacroYing’s hand-drawn Canadian rail notebook: the two-column title, legend, nine numbered notes, and the Vancouver → Halifax railway map are laid out as one flexible board. It is an interactive reinterpretation rather than a pixel-for-pixel copy.

- **Map-shaped layout** — on wide screens, nine note cards sit around a stylized rail line in roughly the same arrangement as the original spread. On phones and tablets the same interactive map stays at a legible scale inside a horizontal pan, with the same cards, stations, filters and route playback.
- **Material You** — Canadian-red design tokens, tonal surfaces, rounded cards and pill controls. Light and dark themes follow the system by default and can be switched manually, saved in `localStorage` (`truenorth.theme`).
- **Interactive notes** — open any station or note card to read the full original field note plus extra context and a field tip; filter by cities, scenery or regions; mark notes visited (`truenorth.visited`), or tap “Surprise me”.
- **Playable route** — “Play route” moves a train from Vancouver to Halifax, highlights each stop and announces the current region; it respects reduced-motion preferences.
- **Field guide extras** — a route overview, a packable rail-kit checklist (saved in `truenorth.kit`), water links for the lakes and the St. Lawrence, and quick openers for the three cities.
- **Single-file page** — `truenorth/index.html` contains all markup, styles and vanilla JavaScript. No external fonts, images, scripts or trackers.
- **Original content** — title, route shape, legend, numbering and the wording of all nine notes follow MacroYing’s handwritten spread (Dec 26, 2026 · No. 250847 · CC BY-NC 4.0).

Source: [`truenorth/index.html`](truenorth/index.html).

---

## DSData

**Live:** <https://toys.macroying.cn/dsdata/>

Open the `.zip` you get from DeepSeek (Settings → Data → Export) and explore it locally.

- **Direct `.zip` import** — parses `manifest.json`, `chat_sessions/*.json` and the attachment folders with JSZip; also accepts a `.json` backup exported by the app.
- **Chat replay** — user/assistant bubbles, thinking blocks with elapsed time, web search results, opened pages, file/image attachments, KaTeX math, syntax-highlighted code, and a branch pager for regenerated messages.
- **Visual statistics** — activity timeline, calendar heatmap, top sessions, messages by hour/weekday, thinking ratio, tool/search usage, attachments, and a sortable session table; CSV / JSON export and copyable summary.
- **Deep settings** — theme, language, density, font scale, motion, bubble/document/compact layout, font size, line height, per-fragment visibility (thinking, tools, search, files), code wrapping, long-text threshold, token badges, and full data/cache controls.
- **Offline-first** — IndexedDB cache (sessions + attachments) so a reload reopens the old dataset without re-importing; export/import of backups and settings.
- **Monochrome design** — black/white/gray Material Design 3 tokens, light + dark, responsive down to phones.

The 「Load sample data」 button opens a small synthetic export (36 fabricated conversations, no real user data) so the UI can be explored without importing your own archive.

Plain HTML/CSS/JS — no build step. Sources are in [`dsdata/`](dsdata/) (`js/normalize.js` parses the export, `js/store.js` handles import and IndexedDB, `js/chat.js` renders conversations, `js/stats.js` draws the dashboard). Vendored libraries: JSZip, marked, DOMPurify, KaTeX, highlight.js.

To serve locally: `python3 -m http.server 8080` from the repository root, then open `/dsdata/`.

---

## Liquid Notes

**Live:** <https://toys.macroying.cn/notes/>

An Obsidian-style markdown vault that lives in your browser, wrapped in real liquid glass — the chrome around the notes is the [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) kit, drawn in WebGL2 with refraction and dispersion rather than a CSS blur.

![Liquid Notes](preview.png)

### What it does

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

### Stack

React 19 + TypeScript + Vite 8 + Tailwind CSS 4, CodeMirror 6 (`@codemirror/lang-markdown` GFM parser, `@lezer/markdown`), `marked` + `dompurify`, Liquid Glass UI components (`@ui-sdk/react` beta) installed verbatim from the kit's registry.

---

## Development

```bash
npm install
npm run dev        # http://127.0.0.1:5173 (Liquid Notes)
npm run build      # type-check, build, and pack ./deploy for hosting
```

DSData and True North via Rail have no build step; edit `dsdata/` or `truenorth/` directly and reload.

## Deployment

Hosted on [热铁盒网页托管 (Retinbox)](https://docs.retiehe.com/host/) at `toys.macroying.cn`.
`rth-host.json` points the auto-deploy CLI at site `toys.macroying.cn`, runs the `build` script, and uploads `deploy/` as the site root:

```bash
npm run deploy     # needs RTH_API_KEY in the environment
```

`deploy/` contains a small toy index at `/`, Liquid Notes under `/notes/` (Vite `base: '/notes/'`), DSData copied verbatim under `/dsdata/`, and True North via Rail under `/truenorth/`. Pushing to `main` runs [.github/workflows/deploy.yml](.github/workflows/deploy.yml), which uses the repository secret `RTH_API_KEY`.

## Notes

- Liquid Notes' glass needs WebGL2; where it is unavailable the buttons fall back to CSS, while the switch and slider (pure shader controls) stay blank — that is a kit limitation, not a bug in the notes app.
- DSData keeps large exports in IndexedDB; browsers may evict that cache under storage pressure (Settings → Data lets you re-import or clear it).
- Everything is client-side: no accounts, no server, no data leaves the browser.

## Credits

- [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) by Bilal Gürsen — the component kitchen, installed as-is under `src/components/liquid-glass/`.
- [JSZip](https://stuk.github.io/jszip/), [marked](https://marked.js.org/), [DOMPurify](https://github.com/cure53/DOMPurify), [KaTeX](https://katex.org/), [highlight.js](https://highlightjs.org/), [mdui](https://www.mdui.org/).
- [CodeMirror](https://codemirror.net/) and the Lezer markdown grammar.

MIT — see [LICENSE](LICENSE).
