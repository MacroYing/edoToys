// Assembles the retiehe (热铁盒) deployment folder.
//
// Layout uploaded to the site root:
//   deploy/index.html          -> toy index (Liquid Notes + DSData + True North via Rail)
//   deploy/notes/...           -> Liquid Notes app (Vite build, base "/notes/")
//   deploy/dsdata/...          -> DSData static app (plain HTML/CSS/JS, no build)
//   deploy/truenorth/...       -> True North via Rail single-file page
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const distDir = join(projectRoot, 'dist')
const dsdataDir = join(projectRoot, 'dsdata')
const truenorthDir = join(projectRoot, 'truenorth')
const deployDir = join(projectRoot, 'deploy')

if (!existsSync(join(distDir, 'index.html'))) {
  console.error('[pack-deploy] dist/index.html not found — run `vite build` first.')
  process.exit(1)
}

if (!existsSync(join(dsdataDir, 'index.html'))) {
  console.error('[pack-deploy] dsdata/index.html not found.')
  process.exit(1)
}

if (!existsSync(join(truenorthDir, 'index.html'))) {
  console.error('[pack-deploy] truenorth/index.html not found.')
  process.exit(1)
}

rmSync(deployDir, { recursive: true, force: true })
mkdirSync(join(deployDir, 'notes'), { recursive: true })
cpSync(distDir, join(deployDir, 'notes'), { recursive: true })
cpSync(dsdataDir, join(deployDir, 'dsdata'), {
  recursive: true,
  filter: (src) => !/(\/dev|\/DESIGN\.md|\/\.DS_Store)$/.test(src),
})
mkdirSync(join(deployDir, 'truenorth'), { recursive: true })
cpSync(truenorthDir, join(deployDir, 'truenorth'), {
  recursive: true,
  filter: (src) => !/(\/dev|\/DESIGN\.md|\/\.DS_Store)$/.test(src),
})

const dsdataBytes = (function size(dir) {
  let total = 0
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) total += size(full)
    else total += statSync(full).size
  }
  return total
})(join(deployDir, 'dsdata'))

const landing = `<!doctype html>
<html lang="zh-CN" data-theme="light">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#f5f5f4" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="#0f0f0f" media="(prefers-color-scheme: dark)" />
    <link
      rel="icon"
      href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23141414'/%3E%3Ctext x='32' y='45' font-family='system-ui, sans-serif' font-size='30' font-weight='600' fill='white' text-anchor='middle'%3ET%3C/text%3E%3C/svg%3E"
    />
    <title>toys · macroying</title>
    <style>
      :root {
        --bg: #f5f5f4;
        --bg-card: #ffffff;
        --text: #111112;
        --text-2: #5d5d60;
        --text-3: #8e8e91;
        --line: rgba(0, 0, 0, 0.1);
        --hover: rgba(0, 0, 0, 0.04);
        --shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
        --radius: 18px;
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --bg: #0f0f0f;
          --bg-card: #191919;
          --text: #f2f2f2;
          --text-2: #a9a9ac;
          --text-3: #828285;
          --line: rgba(255, 255, 255, 0.12);
          --hover: rgba(255, 255, 255, 0.05);
          --shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
        }
      }
      * { box-sizing: border-box; }
      html, body { height: 100%; }
      body {
        margin: 0;
        background: var(--bg);
        color: var(--text);
        font: 15px/1.6 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC",
          "Noto Sans SC", sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      main {
        max-width: 880px;
        margin: 0 auto;
        padding: clamp(28px, 8vw, 96px) clamp(20px, 5vw, 40px) 64px;
      }
      .eyebrow {
        font-size: 12px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--text-3);
      }
      h1 {
        margin: 10px 0 6px;
        font-size: clamp(28px, 5vw, 40px);
        line-height: 1.15;
        letter-spacing: -0.02em;
        font-weight: 650;
      }
      .lede { margin: 0 0 34px; color: var(--text-2); max-width: 46ch; }
      .toys { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); }
      a.toy {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 22px 22px 20px;
        border: 1px solid var(--line);
        border-radius: var(--radius);
        background: var(--bg-card);
        color: inherit;
        text-decoration: none;
        box-shadow: var(--shadow);
        transition: transform 0.18s ease, border-color 0.18s ease, background 0.18s ease;
      }
      a.toy:hover { transform: translateY(-2px); border-color: var(--text-3); }
      a.toy:active { transform: none; background: var(--hover); }
      .toy-head { display: flex; align-items: center; gap: 10px; }
      .toy-icon {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        display: grid;
        place-items: center;
        background: var(--text);
        color: var(--bg);
      }
      .toy-icon svg { width: 19px; height: 19px; }
      .toy--truenorth .toy-icon { background: #b3261e; color: #fff8f6; }
      .toy--truenorth .toy-icon svg { width: 20px; height: 22px; }
      .toy--truenorth:hover { border-color: #b3261e; }
      @media (prefers-color-scheme: dark) {
        .toy--truenorth .toy-icon { background: #ffb4ab; color: #690005; }
        .toy--truenorth:hover { border-color: #ffb4ab; }
      }
      .toy-name { font-size: 17px; font-weight: 600; letter-spacing: -0.01em; }
      .toy-desc { color: var(--text-2); font-size: 14px; margin: 0; }
      .toy-meta { margin-top: auto; padding-top: 6px; font: 12px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--text-3); }
      footer { margin-top: 40px; font-size: 13px; color: var(--text-3); }
      footer a { color: var(--text-2); text-decoration: none; border-bottom: 1px solid var(--line); }
      footer a:hover { color: var(--text); }
    </style>
  </head>
  <body>
    <main>
      <div class="eyebrow">toys.macroying.cn</div>
      <h1>一些自用的小工具</h1>
      <p class="lede">纯静态页面，数据留在本地浏览器里。随便看看。</p>
      <div class="toys">
        <a class="toy toy--truenorth" href="/truenorth/">
          <div class="toy-head">
            <span class="toy-icon" aria-hidden="true">
              <svg viewBox="0 0 100 112" fill="currentColor"><path d="M50 6 57.5 25 69.5 18.5 67 34.5 85.5 29.5 76.5 45.5 91 51 71.5 60.5 75 76 58 69.5 50 87 42 69.5 25 76 28.5 60.5 9 51 23.5 45.5 14.5 29.5 33 34.5 30.5 18.5 42.5 25Z"/><path d="M50 81V110" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>
            </span>
            <span class="toy-name">True North via Rail</span>
          </div>
          <p class="toy-desc">从温哥华到哈利法克斯的加拿大铁路手绘笔记：Material You 交互式地图、九篇原稿笔记、筛选、路线播放与随身清单。</p>
          <span class="toy-meta">/truenorth</span>
        </a>
        <a class="toy" href="/notes/">
          <div class="toy-head">
            <span class="toy-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 4.5h9.5L20 9v10.5H6z" /><path d="M15 4.5V9h5M9 13h8M9 16.5h5" /></svg>
            </span>
            <span class="toy-name">Liquid Notes</span>
          </div>
          <p class="toy-desc">Obsidian 风格的 Markdown 笔记库，玻璃质感，全部本地存储。</p>
          <span class="toy-meta">/notes</span>
        </a>
        <a class="toy" href="/dsdata/">
          <div class="toy-head">
            <span class="toy-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3.5L3 8.2l9 4.8 9-4.8z" /><path d="M3 12.5L12 17.3l9-4.8M3 16.8L12 21.6l9-4.8" /></svg>
            </span>
            <span class="toy-name">DSData</span>
          </div>
          <p class="toy-desc">打开 DeepSeek 官方导出的对话数据包：聊天回放、检索与可视化统计。</p>
          <span class="toy-meta">/dsdata</span>
        </a>
      </div>
      <footer>
        <a href="https://github.com/MacroYing/edoToys">GitHub</a>
      </footer>
    </main>
  </body>
</html>
`

writeFileSync(join(deployDir, 'index.html'), landing)
writeFileSync(join(deployDir, 'robots.txt'), 'User-agent: *\nAllow: /\n')

console.log(
  `[pack-deploy] deploy/ ready — notes/ + dsdata/ (${(dsdataBytes / 1024 / 1024).toFixed(2)} MB) + truenorth/ + toy index`,
)
