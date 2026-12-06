import type { ResolvedLanguage } from './settings'
import type { Note } from './store'

const now = Date.now()

const welcomeEn = `# Welcome to Liquid Notes

A quiet markdown vault, written in glass. Notes live in this browser; the chrome around them is the Liquid Glass kit — real refraction drawn in WebGL, not a CSS blur.

## What you can do

- Write in **Write** and read in **Read**, switched above the note.
- Press **New note** in the top bar for a blank page.
- Search the vault from the sidebar — it knows every note by title and by body.
- Link notes with [[Markdown playground|a wiki link]]: clicking it opens that note.
- Open **More** for rename, duplicate, delete, import, export and settings.
- Switch between light and dark in the top bar, or under **Settings → Appearance**.
- Change the interface language under **Settings → General**.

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

const playgroundEn = `# Markdown playground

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

const designEn = `# Glass on the controls, plain panels

The kit has one architectural rule: **glass belongs to the controls, panels stay plain**. A sidebar is a panel. A toolbar is glass.

## One height per row

Every row of controls is either 40 or 48 px tall, and every control in the row takes the size that gives it that height. Tabs, buttons and a button group at \`md\` are 40. A row that holds a search or a select is 48.

## Clear glass needs something to bend

Clear glass samples what is painted behind it — background colours, gradients, images and text — and refracts it. Over a flat, empty panel it reads as a grey pill. So the page behind this glass is a soft field of grey rather than a solid surface.

> It cannot see shadows, pseudo-elements, conic gradients or CSS filters. That is why the scene is built from radial gradients only.

## Panels stay quiet

The editor and the note list are plain translucent panels. The glass sits on top of them, in the toolbar and in the buttons, where it can catch the scene behind the window.

## A note on restraint

One main action per screen. Everything else is a quiet button, a tab, or a menu item. Light and dark are two faces of the same monochrome palette.`

const welcomeZh = `# 欢迎使用 Liquid Notes

一个安静的 Markdown 笔记库，界面用玻璃写就。笔记保存在这个浏览器里；周围的控件来自 Liquid Glass 组件库 —— 用 WebGL 画出的真实折射，而不是 CSS 模糊。

## 可以做什么

- 在笔记上方切换 **编辑** 与 **阅读**。
- 点击顶栏的 **新建笔记** 得到一张白纸。
- 在侧栏搜索整个笔记库 —— 标题和正文都能搜到。
- 用 [[Markdown 练习场|wiki 链接]] 把笔记连起来，点击即可跳转。
- 打开 **更多** 可以重命名、创建副本、删除、导入、导出和进入设置。
- 顶栏可以在亮色与暗色之间切换，也可以在 **设置 → 外观** 里调整。
- 在 **设置 → 通用** 中切换界面语言。

## 支持的 Markdown

标题、**加粗**、*斜体*、~~删除线~~、\`行内代码\`、[链接](https://www.markdownguide.org)、引用、列表、任务列表、表格和代码块。阅读视图会完整渲染；编辑时只显示光标所在行的标记，像 Obsidian 的实时预览。

> 笔记是一个安静的小地方，放在手边就好。

## 快捷键

| 按键 | 操作 |
| --- | --- |
| \`Ctrl/Cmd + N\` | 新建笔记 |
| \`Ctrl/Cmd + E\` | 编辑 / 阅读 |
| \`Ctrl/Cmd + B\` | 加粗 |
| \`Ctrl/Cmd + I\` | 斜体 |
| \`Ctrl/Cmd + S\` | 立即保存（已自动保存） |

## 玻璃从哪里来

每个控件都会弯曲它背后的画面。面板保持朴素，让控件面前有一块安静的底色。窗口背后的场景只是几团柔和的径向渐变 —— 那是玻璃真正能“看见”的颜料。

随便开始输入吧，不需要手动保存。`

const playgroundZh = `# Markdown 练习场

## 文本

**加粗**、*斜体*、~~删除线~~、\`代码\`、[外部链接](https://example.com)，还有 [[欢迎使用 Liquid Notes|回到首页]]。

## 列表

- 第一项
- 第二项
  - 一个嵌套的想法
- [x] 已完成的任务
- [ ] 还没做完的任务

1. 有序
2. 步骤

## 引用

> 玻璃弯曲背后的世界，文字安静地坐在前面。

## 代码

\`\`\`ts
type Note = { id: string; title: string; content: string }

export const words = (text: string): number =>
  text.trim().split(/\\s+/).filter(Boolean).length
\`\`\`

## 表格

| 部分 | 材质 |
| --- | --- |
| 控件 | 有色与透明玻璃 |
| 面板 | 朴素、半透明 |
| 场景 | 径向渐变 |

## 分割线

---

这个笔记库需要的语法就这些。`

const designZh = `# 玻璃只用在控件上

这套组件只有一个建筑学规则：**玻璃属于控件，面板保持朴素**。侧栏是面板，工具栏是玻璃。

## 一行一个高度

每一行控件要么 40px 要么 48px 高，行内每个控件取让它达到该高度的尺寸。\`md\` 尺寸的标签页、按钮和按钮组是 40；一行里如果有搜索或选择器，就是 48。

## 透明玻璃需要有东西可以弯曲

透明玻璃会对背后的颜色、渐变、图片和文字取样再折射。在纯色空面板上，它看起来只是一枚灰色胶囊。所以这层玻璃背后的页面是柔和的灰色光场，而不是一块实色。

> 它看不见阴影、伪元素、锥形渐变和 CSS 滤镜 —— 所以场景只用径向渐变绘制。

## 面板保持安静

编辑器和笔记列表都是朴素的半透明面板，玻璃浮在它们之上：工具栏和按钮里，能接住背后的场景。

## 关于克制

一屏只有一个主动作。其余都是安静的按钮、标签或菜单项。亮色与暗色，是同一套黑白灰的两面。`

export function seedNotes(lang: ResolvedLanguage): Note[] {
  const zh = lang === 'zh'
  return [
    {
      id: 'seed-welcome',
      title: zh ? '欢迎使用 Liquid Notes' : 'Welcome to Liquid Notes',
      content: zh ? welcomeZh : welcomeEn,
      createdAt: now - 3_600_000,
      updatedAt: now - 60_000,
    },
    {
      id: 'seed-playground',
      title: zh ? 'Markdown 练习场' : 'Markdown playground',
      content: zh ? playgroundZh : playgroundEn,
      createdAt: now - 7_200_000,
      updatedAt: now - 1_800_000,
    },
    {
      id: 'seed-design',
      title: zh ? '玻璃只用在控件上' : 'Glass on the controls',
      content: zh ? designZh : designEn,
      createdAt: now - 86_400_000,
      updatedAt: now - 7_200_000,
    },
  ]
}
