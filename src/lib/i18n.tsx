import { createContext, useContext, useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import type { ResolvedLanguage } from './settings'
import { setLocale } from './utils'

const en = {
  'common.close': 'Close',
  'common.cancel': 'Cancel',
  'common.done': 'Done',
  'common.delete': 'Delete',
  'common.rename': 'Rename',
  'common.newNote': 'New note',
  'note.untitled': 'Untitled note',
  'note.copySuffix': 'copy',

  'app.title': 'Liquid Notes',
  'app.noNote': 'No note open',

  'header.openList': 'Open the note list',
  'header.more': 'More actions',
  'header.themeToLight': 'Switch to light mode',
  'header.themeToDark': 'Switch to dark mode',
  'header.settings': 'Settings',
  'header.newNote': 'New note',

  'sidebar.heading': 'Notes',
  'sidebar.count': '{count} notes',
  'sidebar.searchLabel': 'Search notes',
  'sidebar.searchPlaceholder': 'Search notes',
  'sidebar.searchEmpty': 'No note matches that.',
  'sidebar.localVault': 'Local vault',
  'sidebar.autosaved': 'Autosaved',

  'tabs.close': 'Close {title}',
  'tabs.new': 'New note',

  'view.write': 'Write',
  'view.read': 'Read',
  'view.label': 'Note view',

  'format.label': 'Formatting',
  'format.bold': 'Bold',
  'format.italic': 'Italic',
  'format.strike': 'Strikethrough',
  'format.code': 'Inline code',
  'format.link': 'Link',
  'format.h1': 'Heading 1',
  'format.h2': 'Heading 2',
  'format.bullet': 'Bullet list',
  'format.ordered': 'Numbered list',
  'format.quote': 'Quote',
  'format.task': 'Task',

  'export.button': 'Export',
  'export.pending': 'Exporting',
  'export.success': 'Exported',
  'export.menu': 'Export note',

  'inspector.outline': 'Outline',
  'inspector.backlinks': 'Backlinks',
  'inspector.noteInfo': 'Note info',
  'inspector.words': 'Words',
  'inspector.characters': 'Characters',
  'inspector.created': 'Created',
  'inspector.updated': 'Updated',
  'inspector.noHeadings': 'No headings in this note yet.',
  'inspector.openOutline': 'Open a note to see its outline.',
  'inspector.noBacklinks':
    'No notes link here yet. Type [[{title}]] in another note.',

  'status.words': '{count} words',
  'status.minRead': '{count} min read',
  'status.edited': 'Edited {when}',
  'status.savedAt': 'Saved {time}',
  'status.saving': 'Saving locally…',
  'status.noNote': 'No note is open',

  'editor.placeholder': 'Start writing…',

  'reading.copy': 'Copy',
  'reading.copied': 'Code copied',
  'reading.copyFailed': 'Could not copy the code',

  'menu.rename': 'Rename…',
  'menu.duplicate': 'Duplicate',
  'menu.delete': 'Delete…',
  'menu.format': 'Format',
  'menu.readingView': 'Reading view',
  'menu.import': 'Import markdown…',
  'menu.settings': 'Settings…',
  'menu.about': 'About Liquid Notes',

  'empty.text':
    'This vault lives in your browser. Create a note to start writing — everything is saved locally as you type.',

  'rename.title': 'Rename note',
  'rename.desc': 'Every wiki link that points at this note follows the new title.',
  'rename.label': 'Title',
  'rename.placeholder': 'Note title',
  'rename.action': 'Rename',

  'about.title': 'Liquid Notes',
  'about.desc': 'A local-first markdown vault with a liquid glass interface.',
  'about.p1':
    "Notes are stored in this browser's localStorage — nothing leaves the device. Wiki links like [[Note title]] connect notes, and backlinks are collected for you.",
  'about.p2':
    'The glass controls come from the Liquid Glass UI kit. Editing runs on CodeMirror 6 with a live preview; reading runs on marked.',
  'about.shortcuts':
    'Shortcuts: Mod+N new note · Mod+E switch view · Mod+B bold · Mod+I italic.',
  'about.version': 'Version {version}',

  'delete.title': 'Delete “{title}”?',
  'delete.desc': 'The note is removed from this browser. This cannot be undone.',

  'settings.title': 'Settings',
  'settings.subtitle': 'Preferences are saved with this vault, on this device.',
  'settings.general': 'General',
  'settings.appearance': 'Appearance',
  'settings.data': 'Data',
  'settings.about': 'About',
  'settings.language': 'Language',
  'settings.languageAuto': 'System',
  'settings.languageZh': '中文',
  'settings.languageEn': 'English',
  'settings.theme': 'Theme',
  'settings.themeAuto': 'System',
  'settings.themeLight': 'Light',
  'settings.themeDark': 'Dark',
  'settings.defaultView': 'Default view',
  'settings.viewWrite': 'Write',
  'settings.viewRead': 'Read',
  'settings.sort': 'Sort notes by',
  'settings.sortUpdated': 'Last updated',
  'settings.sortCreated': 'Date created',
  'settings.sortTitle': 'Title',
  'settings.confirmDelete': 'Confirm before deleting',
  'settings.textSize': 'Text size',
  'settings.editorFont': 'Editor font',
  'settings.fontSans': 'Sans serif',
  'settings.fontMono': 'Monospace',
  'settings.pageWidth': 'Page width',
  'settings.widthNarrow': 'Narrow',
  'settings.widthRegular': 'Regular',
  'settings.widthWide': 'Wide',
  'settings.lineNumbers': 'Line numbers',
  'settings.spellcheck': 'Check spelling',
  'settings.storage': 'Storage used',
  'settings.storageValue': '{size} KB',
  'settings.exportBackup': 'Export backup',
  'settings.importMarkdown': 'Import markdown',
  'settings.clearAll': 'Delete all notes',
  'settings.clearTitle': 'Delete every note?',
  'settings.clearDesc': 'All notes in this browser will be removed. This cannot be undone.',
  'settings.clearAction': 'Delete everything',
  'settings.savedNote': 'Changes are saved automatically.',
  'settings.aboutP1':
    'Liquid Notes is a local-first markdown vault. Everything you write stays in this browser.',
  'settings.aboutP2':
    'Built with React, CodeMirror 6 and the Liquid Glass UI kit. Icons by Lucide.',
  'settings.done': 'Done',

  'toast.created': 'Created “{title}”',
  'toast.saved': 'Saved locally',
  'toast.imported': 'Imported {count} notes',
  'toast.noMarkdown': 'No markdown files in that selection',
  'toast.backup': 'Backup downloaded',
  'toast.deleted': 'Note deleted',
  'toast.cleared': 'All notes deleted',
} as const

export type MessageKey = keyof typeof en

const zh: Record<MessageKey, string> = {
  'common.close': '关闭',
  'common.cancel': '取消',
  'common.done': '完成',
  'common.delete': '删除',
  'common.rename': '重命名',
  'common.newNote': '新建笔记',
  'note.untitled': '未命名笔记',
  'note.copySuffix': '副本',

  'app.title': 'Liquid Notes',
  'app.noNote': '没有打开笔记',

  'header.openList': '打开笔记列表',
  'header.more': '更多操作',
  'header.themeToLight': '切换到浅色模式',
  'header.themeToDark': '切换到深色模式',
  'header.settings': '设置',
  'header.newNote': '新建笔记',

  'sidebar.heading': '笔记',
  'sidebar.count': '{count} 篇',
  'sidebar.searchLabel': '搜索笔记',
  'sidebar.searchPlaceholder': '搜索笔记',
  'sidebar.searchEmpty': '没有匹配的笔记。',
  'sidebar.localVault': '本地仓库',
  'sidebar.autosaved': '自动保存',

  'tabs.close': '关闭 {title}',
  'tabs.new': '新建笔记',

  'view.write': '编辑',
  'view.read': '阅读',
  'view.label': '笔记视图',

  'format.label': '格式',
  'format.bold': '加粗',
  'format.italic': '斜体',
  'format.strike': '删除线',
  'format.code': '行内代码',
  'format.link': '链接',
  'format.h1': '一级标题',
  'format.h2': '二级标题',
  'format.bullet': '无序列表',
  'format.ordered': '有序列表',
  'format.quote': '引用',
  'format.task': '任务',

  'export.button': '导出',
  'export.pending': '导出中',
  'export.success': '已导出',
  'export.menu': '导出笔记',

  'inspector.outline': '大纲',
  'inspector.backlinks': '反向链接',
  'inspector.noteInfo': '笔记信息',
  'inspector.words': '字数',
  'inspector.characters': '字符',
  'inspector.created': '创建',
  'inspector.updated': '更新',
  'inspector.noHeadings': '这篇笔记还没有标题。',
  'inspector.openOutline': '打开笔记后显示大纲。',
  'inspector.noBacklinks': '暂时没有笔记链接到这里。在别的笔记里输入 [[{title}]]。',

  'status.words': '{count} 字',
  'status.minRead': '约 {count} 分钟',
  'status.edited': '编辑于 {when}',
  'status.savedAt': '已保存 {time}',
  'status.saving': '正在保存…',
  'status.noNote': '没有打开笔记',

  'editor.placeholder': '开始写点什么…',

  'reading.copy': '复制',
  'reading.copied': '代码已复制',
  'reading.copyFailed': '复制失败',

  'menu.rename': '重命名…',
  'menu.duplicate': '创建副本',
  'menu.delete': '删除…',
  'menu.format': '格式',
  'menu.readingView': '阅读视图',
  'menu.import': '导入 Markdown…',
  'menu.settings': '设置…',
  'menu.about': '关于 Liquid Notes',

  'empty.text': '笔记保存在浏览器里。新建一篇笔记开始书写 —— 输入时自动保存。',

  'rename.title': '重命名笔记',
  'rename.desc': '指向这篇笔记的 wiki 链接会一起更新。',
  'rename.label': '标题',
  'rename.placeholder': '笔记标题',
  'rename.action': '重命名',

  'about.title': 'Liquid Notes',
  'about.desc': '一个本地优先、带液态玻璃界面的 Markdown 笔记库。',
  'about.p1':
    '笔记保存在浏览器的 localStorage 中，不会离开这台设备。用 [[笔记标题]] 这样的 wiki 链接把笔记连起来，反向链接会自动汇总。',
  'about.p2':
    '玻璃控件来自 Liquid Glass UI 组件库；编辑基于 CodeMirror 6 实时预览，阅读视图由 marked 渲染。',
  'about.shortcuts': '快捷键：Mod+N 新建 · Mod+E 切换视图 · Mod+B 加粗 · Mod+I 斜体。',
  'about.version': '版本 {version}',

  'delete.title': '删除「{title}」？',
  'delete.desc': '这篇笔记会从浏览器中移除，无法恢复。',

  'settings.title': '设置',
  'settings.subtitle': '偏好设置保存在本机，与笔记库一起。',
  'settings.general': '通用',
  'settings.appearance': '外观',
  'settings.data': '数据',
  'settings.about': '关于',
  'settings.language': '界面语言',
  'settings.languageAuto': '跟随系统',
  'settings.languageZh': '中文',
  'settings.languageEn': 'English',
  'settings.theme': '主题',
  'settings.themeAuto': '跟随系统',
  'settings.themeLight': '浅色',
  'settings.themeDark': '深色',
  'settings.defaultView': '默认视图',
  'settings.viewWrite': '编辑',
  'settings.viewRead': '阅读',
  'settings.sort': '笔记排序',
  'settings.sortUpdated': '最近更新',
  'settings.sortCreated': '创建时间',
  'settings.sortTitle': '标题',
  'settings.confirmDelete': '删除前确认',
  'settings.textSize': '字号',
  'settings.editorFont': '编辑字体',
  'settings.fontSans': '无衬线',
  'settings.fontMono': '等宽',
  'settings.pageWidth': '页面宽度',
  'settings.widthNarrow': '窄',
  'settings.widthRegular': '标准',
  'settings.widthWide': '宽',
  'settings.lineNumbers': '显示行号',
  'settings.spellcheck': '拼写检查',
  'settings.storage': '占用空间',
  'settings.storageValue': '{size} KB',
  'settings.exportBackup': '导出备份',
  'settings.importMarkdown': '导入 Markdown',
  'settings.clearAll': '删除全部笔记',
  'settings.clearTitle': '删除所有笔记？',
  'settings.clearDesc': '浏览器中的全部笔记都会被移除，无法恢复。',
  'settings.clearAction': '全部删除',
  'settings.savedNote': '更改会自动保存。',
  'settings.aboutP1': 'Liquid Notes 是一个本地优先的 Markdown 笔记库，写下的内容只留在这个浏览器里。',
  'settings.aboutP2': '使用 React、CodeMirror 6 与 Liquid Glass UI 构建，图标来自 Lucide。',
  'settings.done': '完成',

  'toast.created': '已创建「{title}」',
  'toast.saved': '已保存到本地',
  'toast.imported': '已导入 {count} 篇笔记',
  'toast.noMarkdown': '所选文件中没有 Markdown',
  'toast.backup': '备份已下载',
  'toast.deleted': '笔记已删除',
  'toast.cleared': '全部笔记已删除',
}

const dictionaries: Record<ResolvedLanguage, Record<MessageKey, string>> = { en, zh }

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match,
  )
}

export function translate(
  lang: ResolvedLanguage,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const dict = dictionaries[lang] ?? en
  return interpolate(dict[key] ?? en[key] ?? key, vars)
}

type I18nValue = {
  lang: ResolvedLanguage
  t: (key: MessageKey, vars?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nValue>({
  lang: 'en',
  t: (key, vars) => interpolate((en[key] ?? key) as string, vars),
})

export function I18nProvider({ lang, children }: { lang: ResolvedLanguage; children: ReactNode }) {
  const value = useMemo<I18nValue>(
    () => ({ lang, t: (key, vars) => translate(lang, key, vars) }),
    [lang],
  )

  useEffect(() => {
    setLocale(lang === 'zh' ? 'zh-CN' : 'en-US')
  }, [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  return useContext(I18nContext)
}
