# DSData — 模块契约（团队协作版）

DeepSeek 官方导出对话查看器。纯静态，无构建步骤，所有依赖已本地化在 `js/vendor/`。
部署在 `https://toys.macroying.cn/dsdata/`（热铁盒，随 GitHub push 自动构建）。

## 文件与所有权

只改自己名下的文件，避免冲突：

| 文件 | 负责人 |
| --- | --- |
| `index.html`, `css/base.css`, `js/util.js`, `js/i18n.js`, `js/store.js`, `js/settings.js`, `js/app.js` | Lead |
| `js/chat.js`, `css/chat.css`, `dev/test-chat.html` | chat-viewer |
| `js/stats.js`, `css/stats.css`, `dev/test-stats.html` | stats-view |
| `js/normalize.js`, `js/vendor/*`, `demo/sample-export.zip`（合成示例数据，由 dsdata-build/scripts/build-demo.mjs 生成）, `dev/mock-store.js` | Lead（只读） |

不要修改别人的文件；需要接口变更先在团队消息里说，由 Lead 改契约。

## 全局对象

页面按顺序加载：`js/vendor/jszip.min.js`、`vendor/marked.umd.js`、`vendor/purify.min.js`、`vendor/katex.min.js`、`vendor/auto-render.min.js`、`vendor/highlight.min.js`、`js/util.js`、`js/i18n.js`、`js/normalize.js`、`js/store.js`、`js/settings.js`、`js/chat.js`、`js/stats.js`、`js/app.js`。

所有模块挂在 `window.DS` 下：

```
DS.util  DS.i18n  DS.normalize  DS.store  DS.settings  DS.chat  DS.stats  DS.app  DS.state
```

`DS.state = { data, sessionId, view }`（Lead 维护，只读消费）。`data = { meta, sessions, attachments }`。

## 聊天模块契约（chat-viewer）

```js
DS.chat = {
  mount(containerEl),        // 只调用一次；建结构、绑事件
  open(session, opts),       // session 是 normalize.js 产出的对象；opts = {}
  refresh(),                 // 设置/语言变化后重绘当前会话，保留滚动位置与展开状态
  destroy()                  // 切走视图时清理
}
```
- 容器由 Lead 提供（`#chat-root`），模块负责内部 DOM 与全部交互。
- 数据：`session.messages` 是当前活动路径（已带 `branch:{parentId,index,count}`）。
  切换分支后需要重绘：调用 `DS.store.buildPath(session, choices)`（见下）或自己沿
  `session.nodes/children` 重算；切换后的 choices 缓存在模块内，`refresh()` 保留。
- 附件：`fragment.type === 'FILE'` 的 `file.exportPath` → `await DS.store.getAttachmentUrl(exportPath)`；
  返回 `null` 时显示"附件未缓存（重新导入以查看）"。图片缩略图 + 点击大图预览；非图片显示文件卡片。
- 文本渲染：优先 `DS.util.md(text)`（marked + DOMPurify + highlight + KaTeX 的已封装版本），
  失败时退回纯文本。所有来自导出的文本都不可信，必须走 md/escape，绝对不要裸 innerHTML 插入。
- 使用 `DS.i18n.define({zh:{...},en:{...}})` 注册自己的文案键（`chat.*`），用 `DS.i18n.t(key, vars)` 取词；
  未注册的键返回 key 本身，勿硬编码中文。
- 设置：`DS.settings.get()` 读当前设置；订阅 `DS.settings.onChange(cb)`，cb 里调 `refresh()`。
  样式优先用 `css/base.css` 的 CSS 变量（见下），自己补充的变量加 `--chat-` 前缀。
- 事件总线：`DS.app.toast(text, type)`（type: info/success/warn/error）；`DS.app.copyText(text)`。
- 需支持的设置项（必须在渲染中真实生效）：`chat.viewMode`(bubble|document|compact)、
  `chat.showThinking`(auto|expanded|collapsed|hidden)、`chat.showTools`(show|collapsed|hidden)、
  `chat.showSearchResults`(show|collapsed|hidden)、`chat.showFiles`(inline|collapsed|hidden)、
  `chat.showTokens`、`chat.showAvatars`、`chat.showBranchPager`、`chat.markdown`、
  `chat.codeWrap`(wrap|scroll)、`chat.lineHeight`、`chat.fontSize`、`chat.timeFormat`(absolute|relative|hidden)、
  `chat.showMessageActions`、`chat.expandLongText`(数字，超过即折叠)。
- 必做功能：消息时间分隔、用户/助手区分、thinking 折叠块（含耗时）、工具调用卡片
  （search/open/find/imageSearch/readLink，展示 URL/标题/摘要，链接 target=_blank rel=noopener）、
  CONTENT_FILTER/INCOMPLETE 状态标记、分支切换器（‹ 2/5 ›）、会话内搜索（标题栏放大镜或 Ctrl/Cmd+F，
  高亮 + 上一个/下一个 + 计数）、复制消息（markdown/纯文本）、回到顶部/底部按钮、
  会话头部（标题、时间、消息数、token、占位状态 chips）、URL hash 定位 `#m-<messageId>`、
  "加载更早消息"（>150 条时分批，每次 80 条）或等效性能保护、键盘可达、aria 标签、
  空会话/无消息态、移动端布局。
- 响应式：`css/base.css` 已有断点变量；聊天在 <720px 时消息占满宽度、操作按钮常显、代码块横向滚动。
- 测试页 `dev/test-chat.html`（你自己写）：加载 `dev/mock-store.js` 提供的数据，独立跑通全部设置项。
  本地起服务：`cd /root/workspace && python3 -m http.server 8080`，
  打开 `http://127.0.0.1:8080/edoToyS/dsdata/dev/test-chat.html`。
  截图验证：`cd /root/workspace/dsdata-build && node scripts/shot.mjs <url> <out.png> [width] [height]`
  （puppeteer-core + 本机 chromium，Lead 提供；宽 390 高 844 测手机、1280x800 测桌面）。

## 统计模块契约（stats-view）

```js
DS.stats = {
  mount(containerEl),
  render(opts),   // opts = { scope: 'global'|'session', data, session }，缺省 global
  refresh(),      // 设置/语言变化后重绘
  destroy()
}
```
- 容器 `#stats-root`。数据来自 `DS.state.data.sessions`（已 normalize，含 tokens/chars/日期/类型计数）
  与 `DS.state.data.meta`；会话级用传入的 session。
- 至少包含：概览指标卡、时间趋势（日/周/月粒度，tokens/messages/chars 指标切换）、
  会话 Top N 排行、消息量按时段/星期分布、角色占比、thinking/搜索/工具调用统计、
  附件类型分布、活跃日历热力图、会话明细表（可排序、点击跳转会话 → 调 `DS.app.openSession(id)`）。
- 图表全部手写内联 SVG/div（无第三方图表库），灰度配色，支持深色主题（用 CSS 变量），
  响应式（<720px 图表纵向堆叠、字号缩小），动画遵守 `prefers-reduced-motion`。
- 可交互：时间范围筛选（7/30/90/全部/自定义）、粒度、指标、导出 CSV/JSON（可直接用
  `DS.util.download(name, text, mime)`），空数据态，加载态（数据集大时用 `requestIdleCallback` 或分块渲染）。
- 设置项（必须真实生效）：`stats.defaultRange`、`stats.metric`(tokens|messages|chars)、
  `stats.granularity`(day|week|month)、`stats.topN`、`stats.showHeatmap`、`stats.showTables`、
  `stats.chartStyle`(bar|line)、`stats.percentMode`(tokens|messages)。
- i18n 同上，注册 `stats.*` 键。样式用 `css/base.css` 变量，自定义变量前缀 `--stats-`。
- 测试页 `dev/test-stats.html` 自写，同上用 `dev/mock-store.js` 和 `scripts/shot.mjs` 验证。

## 设计系统：黑白灰 mdui 3（CSS 变量，全部在 base.css 定义）

页面背景渐变/纯色、表面色、文字色、描边、圆角、阴影、间距都通过变量：

```css
--ds-bg, --ds-bg-elevated, --ds-surface, --ds-surface-2, --ds-surface-3
--ds-text, --ds-text-2, --ds-text-3, --ds-line, --ds-line-strong
--ds-invert-bg, --ds-invert-text        /* 主按钮：黑底白字（暗色主题反转） */
--ds-focus, --ds-hover, --ds-active
--ds-radius-sm: 10px; --ds-radius: 16px; --ds-radius-lg: 22px; --ds-radius-pill
--ds-shadow-1, --ds-shadow-2; --ds-font-sans; --ds-mono
--ds-space-1..6; --ds-header-h; --ds-sidebar-w
--ds-success/--ds-warn/--ds-danger（也保持灰阶：分别是 #2f2f2f/#5a5a5a/#111 或深色下反转，用图案/图标区分）
```
- 主题：`<html data-theme="light|dark">`，`auto` 跟随 `prefers-color-scheme`。
- 字号缩放：`<html data-font-scale>` 下 `--ds-font-scale` 生效，聊天/统计字号用 `rem` 或 `calc`。
- 密度：`<html data-density="comfortable|compact">`。
- 动效：`<html data-motion="off">` 时全部 transition/animation 关闭。
- 视觉：Material You 大圆角、描边卡片、pill 按钮、克制的灰度层级；无彩色强调色；
  图表用灰度阶 `--ds-chart-1..6`（深→浅，深色主题反转）。

## i18n

```js
DS.i18n.t(key, vars)          // 缺键返回 key；vars 用 {name} 插值
DS.i18n.define({zh:{...}, en:{...}})  // 模块自注册，合并
DS.i18n.setLang('auto'|'zh'|'en')
DS.i18n.lang()                // 当前生效 'zh'|'en'
DS.i18n.onChange(cb)          // 语言切换后回调；模块在 cb 里 refresh()
```
Lead 提供 `common.*`、`settings.*`、`app.*` 键；聊天/统计只用自己的前缀。

## util

```js
DS.util.el(tag, attrs, children)      // attrs 支持 class/text/html/on*；返回 Element
DS.util.esc(s)                        // HTML 转义
DS.util.md(text)                      // markdown -> 安全 HTML 字符串（含代码高亮/KaTeX）
DS.util.fmtNum(n) fmtCompact(n)       // 1,234 / 1.2k
DS.util.fmtTokens(n)                  // 1,234 / 12.3k / 1.2M
DS.util.fmtBytes(n) fmtDuration(sec) fmtDate(ts, style) fmtDay(ts)
DS.util.fmtRel(ts)                    // 3 天前
DS.util.debounce(fn, ms) DS.util.throttle(fn, ms)
DS.util.download(name, content, mime) DS.util.copy(text)
DS.util.svgIcon(name)                 // 内置单色图标字符串：search/copy/chevron/close/settings/...
DS.util.chart?                        // 无，统计自己画
```

## store

```js
DS.store.init() -> Promise<void>      // 读 IndexedDB 缓存
DS.store.importFile(file) -> Promise<{meta, sessions, attachments}>  // .zip / .json
DS.store.onProgress(cb)               // {phase:'reading'|'parsing'|'attachments'|'saving'|'done', done,total,label}
DS.store.getData()                    // 当前数据（未导入返回 null）
DS.store.getSession(id)               // normalized session
DS.store.buildPath(session, choices)  // choices: {parentId: childNodeId}，返回重算 messages 的 session（不改原对象）
DS.store.getAttachmentUrl(exportPath) -> Promise<ObjectURL|null>
DS.store.getAttachment(exportPath) -> Promise<Blob|null>
DS.store.clearCache() -> Promise<void>
DS.store.getCacheInfo() -> Promise<{sessions, attachments, bytes, savedAt}>
```
`attachments` 是 `{ [exportPath]: {sessionId, fileName, isImage, size, width, height} }`。

## app（Lead）

```js
DS.app.toast(text, type)
DS.app.copyText(text)
DS.app.openSession(id)      // 切到聊天视图并打开会话
DS.app.openStats(scope, sessionId)
DS.app.refreshLayout()
```
`#chat-root` / `#stats-root` 由 app 管理显示隐藏；切视图时调用对应 `destroy()`，回来再 `mount()`。

## 数据

- `normalize.js` 已对真实导出（486 会话）跑通；`fixtures/normalized-mini.json` 是 12 个
  会话的固定测试数据（含分支、CONTENT_FILTER、图片、搜索工具、空标题）。
- `dev/mock-store.js`：把这份 fixture 包装成与 `DS.store` 同形的接口，供 `dev/test-*.html` 用；
  附件路径映射到 `/dsdata-build/fixtures/attachments/<basename>`。
- 本地服务根目录必须是 `/root/workspace`（这样 `edoToyS/dsdata` 与 `dsdata-build/fixtures` 都能访问）。

## 验收

- 桌面 1280×800 与手机 390×844 截图无横向溢出；深色/浅色都正常。
- 导入 `demo/sample-export.zip` 后聊天与统计全部可见；控制台无报错。
- 所有设置项切换后立即生效且刷新后保留（localStorage）。
- 无网络请求（除本地资源）；无外部 CDN。
