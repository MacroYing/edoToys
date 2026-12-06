export type ThemeMode = 'system' | 'light' | 'dark'
export type LanguageSetting = 'system' | 'zh' | 'en'
export type ResolvedLanguage = 'zh' | 'en'
export type ResolvedTheme = 'light' | 'dark'
export type ViewMode = 'write' | 'read'
export type EditorFont = 'sans' | 'mono'
export type PageWidth = 'narrow' | 'regular' | 'wide'
export type SortMode = 'updated' | 'created' | 'title'

export type AppSettings = {
  theme: ThemeMode
  language: LanguageSetting
  fontSize: number
  lineNumbers: boolean
  editorFont: EditorFont
  pageWidth: PageWidth
  spellcheck: boolean
  tabSize: 2 | 4
  defaultView: ViewMode
  confirmDelete: boolean
  sortNotes: SortMode
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  language: 'system',
  fontSize: 16,
  lineNumbers: false,
  editorFont: 'sans',
  pageWidth: 'regular',
  spellcheck: true,
  tabSize: 2,
  defaultView: 'write',
  confirmDelete: true,
  sortNotes: 'updated',
}

const KEY = 'liquid-notes.settings.v2'

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<AppSettings> | null
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_SETTINGS }
    return normalize(parsed)
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // storage full or unavailable
  }
}

function normalize(parsed: Partial<AppSettings>): AppSettings {
  const theme: ThemeMode =
    parsed.theme === 'light' || parsed.theme === 'dark' || parsed.theme === 'system'
      ? parsed.theme
      : DEFAULT_SETTINGS.theme
  const language: LanguageSetting =
    parsed.language === 'zh' || parsed.language === 'en' || parsed.language === 'system'
      ? parsed.language
      : DEFAULT_SETTINGS.language
  const editorFont: EditorFont = parsed.editorFont === 'mono' ? 'mono' : 'sans'
  const pageWidth: PageWidth =
    parsed.pageWidth === 'narrow' || parsed.pageWidth === 'wide' ? parsed.pageWidth : 'regular'
  const defaultView: ViewMode = parsed.defaultView === 'read' ? 'read' : 'write'
  const sortNotes: SortMode =
    parsed.sortNotes === 'created' || parsed.sortNotes === 'title' ? parsed.sortNotes : 'updated'
  const fontSize =
    typeof parsed.fontSize === 'number' && Number.isFinite(parsed.fontSize)
      ? Math.min(22, Math.max(14, Math.round(parsed.fontSize)))
      : DEFAULT_SETTINGS.fontSize
  return {
    theme,
    language,
    fontSize,
    lineNumbers: Boolean(parsed.lineNumbers),
    editorFont,
    pageWidth,
    spellcheck: parsed.spellcheck !== false,
    tabSize: parsed.tabSize === 4 ? 4 : 2,
    defaultView,
    confirmDelete: parsed.confirmDelete !== false,
    sortNotes,
  }
}

export function resolveTheme(theme: ThemeMode): ResolvedTheme {
  if (theme === 'light' || theme === 'dark') return theme
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function resolveLanguage(language: LanguageSetting): ResolvedLanguage {
  if (language === 'zh' || language === 'en') return language
  const nav = typeof navigator !== 'undefined' ? navigator.language.toLowerCase() : 'en'
  return nav.startsWith('zh') ? 'zh' : 'en'
}

/** Applies the resolved theme to <html> so the glass engine and Tailwind both follow. */
export function applyTheme(theme: ResolvedTheme): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#0a0a0b' : '#f6f6f7')
}

export function applyLanguage(lang: ResolvedLanguage): void {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en'
}
