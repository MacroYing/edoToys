// Assembles the retiehe (热铁盒) deployment folder from Vite's dist/.
//
// Layout uploaded to the site root:
//   deploy/index.html        -> redirects to /notes/
//   deploy/notes/index.html  -> the app (built with base "/notes/")
//   deploy/notes/assets/...  -> hashed JS / CSS
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const distDir = join(projectRoot, 'dist')
const deployDir = join(projectRoot, 'deploy')

if (!existsSync(join(distDir, 'index.html'))) {
  console.error('[pack-deploy] dist/index.html not found — run `vite build` first.')
  process.exit(1)
}

rmSync(deployDir, { recursive: true, force: true })
mkdirSync(join(deployDir, 'notes'), { recursive: true })
cpSync(distDir, join(deployDir, 'notes'), { recursive: true })

const landing = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Liquid Notes</title>
    <link rel="canonical" href="/notes/" />
    <meta http-equiv="refresh" content="0; url=/notes/" />
    <style>
      html, body { height: 100%; margin: 0; }
      body {
        display: grid; place-items: center;
        background: radial-gradient(120% 120% at 20% 10%, #1b1f45 0%, #06070e 60%);
        color: rgba(255, 255, 255, 0.72);
        font: 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
      }
      a { color: #c7d2fe; text-decoration: none; }
      a:hover { text-decoration: underline; }
      .card {
        padding: 28px 32px; border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.06);
        backdrop-filter: blur(12px);
        text-align: center;
      }
      h1 { margin: 0 0 6px; font-size: 18px; letter-spacing: -0.01em; color: #fff; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>Liquid Notes</h1>
      <p>Taking you to <a href="/notes/">/notes/</a>…</p>
    </div>
    <script>location.replace('/notes/')</script>
  </body>
</html>
`

writeFileSync(join(deployDir, 'index.html'), landing)
writeFileSync(join(deployDir, 'robots.txt'), 'User-agent: *\nAllow: /\n')

console.log('[pack-deploy] deploy/ ready — / redirects to /notes/')
