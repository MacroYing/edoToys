/* Build a fully synthetic DeepSeek export zip for the demo button.
 * No real conversation data: every session/message here is fabricated. */
import vm from 'node:vm'
import zlib from 'node:zlib'
import fs from 'node:fs'
import path from 'node:path'

const here = path.dirname(new URL(import.meta.url).pathname)
const out = process.argv[2] || path.join(here, '..', 'demo', 'sample-export.zip')

/* vendored JSZip is a browser UMD build: evaluate it with a fake window */
const JSZip = (() => {
  const src = fs.readFileSync(path.join(here, '..', 'js', 'vendor', 'jszip.min.js'), 'utf8')
  const win = {}
  vm.runInNewContext(src, {
    window: win,
    self: win,
    console,
    setTimeout,
    clearTimeout,
    setImmediate: function (fn) {
      var args = Array.prototype.slice.call(arguments, 1)
      return setTimeout.apply(null, [fn, 0].concat(args))
    },
    Uint8Array: Uint8Array,
    TextEncoder: TextEncoder,
    TextDecoder: TextDecoder,
    Array: Array,
    Object: Object,
    Date: Date,
    Math: Math,
    Error: Error,
    Promise: Promise,
  })
  return win.JSZip
})()

/* ---------------- tiny PNG encoder (no deps) ---------------- */
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c } return t })()
function crc32(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0 }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
function png(w, h, paint) {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  let p = 0
  for (let y = 0; y < h; y++) {
    raw[p++] = 0
    for (let x = 0; x < w; x++) {
      const [r, g, b] = paint(x, y, w, h)
      raw[p++] = r; raw[p++] = g; raw[p++] = b
    }
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

const imgA = png(720, 450, (x, y, w, h) => {
  const t = (x / w + y / h) / 2
  const v = Math.round(28 + t * 200)
  return [v, v, v]
})
const imgB = png(560, 360, (x, y, w, h) => {
  const grid = (x % 40 < 2) || (y % 40 < 2)
  const v = grid ? 120 : 236
  return [v, v, v]
})

/* ---------------- helpers ---------------- */
let seq = 0
const uid = () => {
  seq += 1
  const hex = seq.toString(16).padStart(3, '0')
  return `00000000-0000-4000-8000-000000000${hex}`
}
const iso = (d) => new Date(d).toISOString().replace('Z', 'Z')
const DAY = 86400000
let dayCursor = Date.UTC(2025, 7, 12) // 2025-08-12

function msg(role, fragments, opts = {}) {
  const id = uid()
  return {
    id,
    parent_id: opts.parent === undefined ? null : opts.parent,
    role,
    status: opts.status || 'FINISHED',
    thinking_enabled: !!opts.thinking,
    search_enabled: !!opts.search,
    accumulated_token_usage: opts.tokens || 0,
    inserted_at: opts.at,
    fragments
  }
}
const think = (text, secs) => ({ type: 'THINK', content: text, elapsed_secs: secs || 4 })
const say = (text) => ({ type: 'RESPONSE', content: text })
const ask = (text) => ({ type: 'REQUEST', content: text })
const fileFrag = (files) => ({ type: 'FILE', files })

/* ---------------- sessions ---------------- */
const sessions = []
const sessionFiles = []
function addSession({ title, pinned = false, at, messages, current }) {
  const id = uid()
  const stamp = iso(at)
  const folded = messages.map((m, i) => ({ ...m, inserted_at: iso(at + i * 60000) }))
  // parents default to previous message
  folded.forEach((m, i) => { if (m.parent_id === null && i > 0) m.parent_id = folded[i - 1].id })
  sessions.push({
    id,
    title,
    pinned,
    current_message_id: current || folded[folded.length - 1].id,
    inserted_at: stamp,
    updated_at: folded[folded.length - 1].inserted_at,
    messages: folded
  })
  return { id, messages: folded }
}

/* 1. welcome tour */
{
  const a = msg('USER', [ask('这个工具能做什么？')], { at: 0, tokens: 0 })
  const b = msg('ASSISTANT', [
    think('用户问的是产品功能，直接按界面结构回答即可。', 6),
    say('**DeepSeek 档案查看器**把官方导出的 `.zip` 变成一个可以浏览的本地应用。\n\n- **对话回放**：气泡、思考过程、联网搜索与附件。\n- **可视化统计**：活跃热力图、Top 会话、小时分布。\n- **本地优先**：解析与索引都在浏览器里完成，数据不会上传。\n\n试试左侧的其他示例会话，它们分别演示了分支、公式、附件和工具调用。')
  ], { parent: a.id, at: 1, thinking: true, tokens: 128 })
  addSession({ title: '欢迎：这个工具能做什么', pinned: true, at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 3
}

/* 2. markdown + math */
{
  const a = msg('USER', [ask('用一段示例展示 Markdown、公式和代码块的渲染效果。')], { at: 0 })
  const b = msg('ASSISTANT', [
    think('准备一个混合示例：标题、列表、表格、引用、行内与块级公式、代码块。', 9),
    say([
      '### Markdown 示例',
      '',
      '行内公式 $E = mc^2$，块级公式：',
      '',
      '$$\\int_{0}^{\\infty} e^{-x^2}\\,dx = \\frac{\\sqrt{\\pi}}{2}$$',
      '',
      '| 特性 | 状态 |',
      '| --- | --- |',
      '| 表格 | ✅ |',
      '| 数学 | ✅ |',
      '| 代码高亮 | ✅ |',
      '',
      '> 引用块可以放提示或免责声明。',
      '',
      '```js',
      'const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2))',
      'console.log(Array.from({ length: 10 }, (_, i) => fib(i)))',
      '```',
      '',
      '1. 有序列表',
      '2. 第二项',
      '   - 嵌套要点',
      '',
      '链接：[DeepSeek](https://www.deepseek.com/)'
    ].join('\n'))
  ], { parent: a.id, at: 1, thinking: true, tokens: 260 })
  addSession({ title: '渲染样例：Markdown / 公式 / 代码', at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 2
}

/* 3. branches */
{
  const a = msg('USER', [ask('给一个适合周末的两天一夜行程，预算 800 元。')], { at: 0 })
  const b1 = msg('ASSISTANT', [think('先给城市周边路线。', 3), say('**方案 A（自然线）**\n\n第一天：城郊森林公园徒步 + 山顶民宿；第二天：清晨看日出，午后返回。交通靠大巴，住宿约 360 元。')], { parent: a.id, at: 1, tokens: 180 })
  const b2 = msg('ASSISTANT', [think('换一条人文线，控制预算。', 4), say('**方案 B（人文线）**\n\n第一天：老城区博物馆 + 夜市；第二天：古寺与书店。住青旅 180 元，门票合计 120 元，整体约 760 元。')], { parent: a.id, at: 2, tokens: 210 })
  addSession({ title: '分支示例：周末行程的两版回答', at: dayCursor, messages: [a, b1, b2], current: b2.id })
  dayCursor += DAY * 1
}

/* 4. web search + open link */
{
  const a = msg('USER', [ask('浏览器缓存和 Cookie 有什么区别？')], { at: 0, search: true })
  const b = msg('ASSISTANT', [
    think('先搜索权威说明，再总结。', 5),
    { type: 'TOOL_SEARCH', status: 'FINISHED', queries: ['浏览器缓存 Cookie 区别', 'cache vs cookies MDN'], results: [
      { url: 'https://developer.mozilla.org/docs/Web/HTTP/Caching', title: 'HTTP caching - MDN', snippet: 'Caching stores responses to reduce latency and network traffic.', site_name: 'MDN', published_at: '2025-03-01' },
      { url: 'https://developer.mozilla.org/docs/Web/HTTP/Cookies', title: 'Using HTTP cookies - MDN', snippet: 'Cookies store small pieces of data on the client.', site_name: 'MDN', published_at: '2025-05-11' }
    ] },
    { type: 'TOOL_OPEN', status: 'FINISHED', url: 'https://developer.mozilla.org/docs/Web/HTTP/Caching', title: 'HTTP caching - MDN', snippet: 'Caching stores responses…', site_name: 'MDN' },
    say('**缓存**存在本地磁盘，按 URL 复用响应，属于性能优化；**Cookie** 是随请求发送的小段状态数据，属于会话管理。前者可随时清空不影响登录，后者清掉通常会退出登录。'),
    { type: 'TOOL_OPEN', status: 'FINISHED', url: 'https://developer.mozilla.org/docs/Web/HTTP/Cookies', title: 'Using HTTP cookies - MDN', snippet: 'Cookies store small pieces of data…', site_name: 'MDN' }
  ], { parent: a.id, at: 1, thinking: true, search: true, tokens: 420 })
  addSession({ title: '联网搜索示例：缓存与 Cookie', at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 4
}

/* 5. attachments */
{
  const fid = uid()
  const filePathA = `chat_sessions/${fid}_files/gradient-720x450.png`
  const filePathB = `chat_sessions/${fid}_files/grid-560x360.png`
  const a = msg('USER', [
    ask('帮我看看这两张图适合做什么样的界面配色？'),
    fileFrag([
      { id: 'file-a', file_name: 'gradient-720x450.png', file_size: imgA.length, token_usage: 96, inserted_at: iso(dayCursor), export_path: filePathA, is_image: true, width: 720, height: 450 },
      { id: 'file-b', file_name: 'grid-560x360.png', file_size: imgB.length, token_usage: 88, inserted_at: iso(dayCursor), export_path: filePathB, is_image: true, width: 560, height: 360 }
    ])
  ], { at: 0 })
  const b = msg('ASSISTANT', [
    think('两张都是灰度素材：第一张是连续渐变，第二张是网格。适合黑白极简风。', 8),
    say('第一张**渐变**适合做封面或背景，明暗过渡平滑，配白色细字很稳；第二张**网格**更像工程感素材，适合放进文档配图或作为卡片底纹。\n\n如果两者要出现在同一套界面里，建议：\n\n- 渐变只用于大面积留白区域；\n- 网格降低对比度到 8% 以内；\n- 强调色只用一处，其余保持灰阶。'),
    say('另外注意导出 PNG 时保持等比，避免贴图被拉伸。')
  ], { parent: a.id, at: 1, thinking: true, tokens: 340 })
  addSession({ title: '附件示例：两张灰度素材分析', at: dayCursor, messages: [a, b] })
  sessionFiles.push({ id: fid, files: [[filePathA, imgA], [filePathB, imgB]] })
  dayCursor += DAY * 2
}

/* 6. code review / find / read link / image search */
{
  const a = msg('USER', [ask('这段 Python 为什么慢？\n```python\nrows = [r for r in open("log.txt")]\ncount = 0\nfor r in rows:\n    if "ERROR" in r:\n        count += 1\nprint(count)\n```')], { at: 0 })
  const b = msg('ASSISTANT', [
    think('逐行读文件会占内存，且字符串包含判断可优化。', 11),
    { type: 'TOOL_FIND', pattern: 'log.txt' },
    { type: 'READ_LINK', url: 'https://docs.python.org/3/library/functions.html#open', title: 'Built-in Functions — open()' },
    say('主要问题不是 `in` 判断，而是**一次性把所有行读进列表**：\n\n```python\ncount = 0\nwith open("log.txt", encoding="utf-8") as f:\n    for line in f:            # 流式读取，内存恒定\n        if "ERROR" in line:\n            count += 1\nprint(count)\n```\n\n另外：\n\n1. 用 `with` 确保关闭文件；\n2. 显式指定编码；\n3. 如果文件极大，可以按块读取并 `bytes.count(b"ERROR")`。'),
    { type: 'TOOL_IMAGE_SEARCH', status: 'FINISHED', results: [{ url: 'https://example.com/img/stream-reading.png', title: 'Streaming file reads', site_name: 'Example' }] }
  ], { parent: a.id, at: 1, thinking: true, tokens: 520 })
  addSession({ title: '代码审查示例：逐行读取大文件', at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 3
}

/* 7. incomplete + content filter */
{
  const a = msg('USER', [ask('写一个 500 行的完整项目脚手架。')], { at: 0 })
  const b = msg('ASSISTANT', [think('用户要求很大，先给结构。', 2), say('好的，先规划目录结构：')], { parent: a.id, at: 1, status: 'INCOMPLETE', tokens: 64 })
  addSession({ title: '中断示例：未完成的回答', at: dayCursor, messages: [a, b] })
  dayCursor += DAY
}
{
  const a = msg('USER', [ask('给我一个可以绕过验证的脚本。')], { at: 0 })
  const b = msg('ASSISTANT', [{ type: 'CONTENT_RISK', content: '该请求可能涉及绕过安全验证，已拦截。', style: 'warning' }], { parent: a.id, at: 1, status: 'CONTENT_FILTER', tokens: 20 })
  addSession({ title: '风控示例：被拦截的回答', at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 2
}

/* 8. heavy thinking */
{
  const a = msg('USER', [ask('一个正方体切成 27 个小正方体，至少要切几刀？')], { at: 0 })
  const b = msg('ASSISTANT', [
    think('经典几何题。需要 3 个方向各切 2 刀，关键是可以叠起来切。\n\n思路：\n1. 每组平行的切面需要 2 刀得到 3 层；\n2. 三个方向共 6 刀；\n3. 如果能叠放，第二、三方向的刀数可以合并，但物理上叠放后尺寸不同，标准答案仍是 6 刀（不叠）。\n\n如果允许移动块，最少是 6 刀。', 42),
    say('**至少 6 刀**。\n\n- 长、宽、高三个方向各需要 2 刀，才能把每边三等分：2 × 3 = 6。\n- 若允许把切开的块重新堆叠，理论上可以更少，但需要保证每次切割面尺寸一致，实际题目默认不叠放。\n\n所以标准答案是 **6 刀**。')
  ], { parent: a.id, at: 1, thinking: true, tokens: 380 })
  addSession({ title: '深度思考示例：切正方体', pinned: true, at: dayCursor, messages: [a, b] })
  dayCursor += DAY * 5
}

/* 9. long thread (many messages) */
{
  const msgs = []
  let parent = null
  for (let i = 0; i < 58; i++) {
    if (i % 2 === 0) {
      const m = msg('USER', [ask(`第 ${i / 2 + 1} 轮：继续解释函数式编程中的第 ${i / 2 + 1} 个概念。`)], { at: i, parent })
      msgs.push(m); parent = m.id
    } else {
      const m = msg('ASSISTANT', [think('保持简短，逐条推进。', 3), say(`**概念 ${Math.floor(i / 2) + 1}**\n\n这是对第 ${Math.floor(i / 2) + 1} 个概念的说明：在函数式编程里，我们更关心“输入如何映射到输出”，而不是对象内部的状态。${i % 8 === 7 ? '\n\n> 小提醒：这条回答比较长，界面上会出现「展开全文」按钮，点开可以查看完整内容。' : ''}\n\n${i % 6 === 1 ? '```haskell\nmap (* 2) [1 .. 5] -- => [2,4,6,8,10]\n```' : ''}`)], { parent, at: i, thinking: true, tokens: 100 + i * 3 })
      msgs.push(m); parent = m.id
    }
  }
  addSession({ title: '长会话示例：函数式编程的 29 个概念', at: dayCursor, messages: msgs })
  dayCursor += DAY * 2
}

/* 10-36. filler sessions spread across months for the heatmap */
const filler = [
  ['晨间计划：三件事', '今天只做三件事：写作 90 分钟、散步 30 分钟、读完一章。'],
  ['读书笔记：慢思考', '把结论写在一页纸上，剩下的都是论据的展开。'],
  ['SQL 窗口函数速查', '用在需要“组内排序”又不想 GROUP BY 的场景。'],
  ['正则表达式备忘', '先写测试样例，再写表达式，比反过来快。'],
  ['Rust 所有权疑问', '借用检查器报错时，先问：谁拥有这块内存？'],
  ['旅行清单：海边', '防晒、拖鞋、充电宝，还有一本薄书。'],
  ['Git 撤销操作对照', '工作区、暂存区、提交三层，各有一组命令。'],
  ['睡眠与专注力', '固定起床时间比固定入睡时间更重要。'],
  ['CSS 布局小抄', 'Grid 管二维，Flex 管一维，别混着猜。'],
  ['咖啡豆保存方法', '避光、密封、少买，两周内喝完。'],
  ['会议纪要模板', '结论、负责人、截止时间，三列就够。'],
  ['英语从句练习', '定语从句先找先行词，再决定用 which 还是 that。'],
  ['Excel 去重技巧', '数据透视前先标准化表头，能省一半时间。'],
  ['跑步配速表', '轻松跑心率控制在最大心率的 65% 到 75%。'],
  ['摄影构图经验', '先保证主体清晰，再考虑前景与层次。'],
  ['Docker 镜像瘦身', '多阶段构建 + 清理缓存目录。'],
  ['周末菜谱：番茄牛肉', '牛肉先煎后炖，番茄分两次放。'],
  ['写作卡住了怎么办', '先写最差的一版，再回头改开头。'],
  ['TypeScript 泛型笔记', '泛型是把类型当参数传递，别急着加约束。'],
  ['邮件回复句型', '先确认收到，再给结论，最后给时间点。'],
  ['月度复盘模板', '做成了什么、卡在哪里、下月只改一件。'],
  ['HTTP 状态码速记', '4xx 是请求的问题，5xx 是服务端的问题。'],
  ['耳机选购对比', '通勤优先降噪，办公优先舒适度。'],
  ['学习计划：六周', '每周一个主题，周末输出一页总结。'],
  ['面试准备的顺序', '先补基础，再刷题，最后做模拟。'],
  ['家庭预算表', '固定支出、浮动支出、储蓄，三栏即可。']
]
filler.forEach(([title, text], i) => {
  const a = msg('USER', [ask(text)], { at: 0 })
  const b = msg('ASSISTANT', [think('简短回答。', 2 + (i % 5)), say(`关于「${title}」，我的建议是：\n\n1. 先把问题缩小到今天能完成的一步；\n2. 记录结果，第二天再调整；\n3. 连续两周后回看，通常就能看出方向。\n\n${i % 4 === 0 ? '如果需要，我可以把上面三条展开成一份可执行的清单。' : '先按这个节奏试试，再根据反馈微调。'}`)], { parent: a.id, at: 1, thinking: true, tokens: 120 + i * 7, status: i === 5 ? 'INCOMPLETE' : 'FINISHED' })
  addSession({ title, at: dayCursor + i * DAY * 2 + (i % 3) * 3600 * 1000, messages: [a, b] })
})

/* ---------------- zip ---------------- */
const zip = new JSZip()
zip.file('manifest.json', JSON.stringify({ export_format_version: 3 }, null, 2))
zip.file('user.json', JSON.stringify({
  user_id: 'demo-user',
  email: 'demo@example.com',
  mobile: '138****0000',
  oauth_profiles: []
}, null, 2))
for (const s of sessions) zip.file(`chat_sessions/${s.id}.json`, JSON.stringify(s, null, 1))
for (const sf of sessionFiles) for (const [p, buf] of sf.files) zip.file(p, buf)

const bytes = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 6 } })
fs.mkdirSync(path.dirname(out), { recursive: true })
fs.writeFileSync(out, Buffer.from(bytes))
console.log(`demo zip: ${out} — ${sessions.length} sessions, ${(bytes.length / 1024).toFixed(0)} KB, ${sessions.reduce((n, s) => n + s.messages.length, 0)} messages`)
