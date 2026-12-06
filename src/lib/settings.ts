import type { EditorSettings } from '@/editor/MarkdownEditor'

export type { EditorSettings }

const KEY = 'liquid-notes.settings.v2'

export const DEFAULT_SETTINGS: EditorSettings = {
  fontSize: 16,
  lineNumbers: false,
}

export function loadSettings(): EditorSettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<EditorSettings>
    return {
      fontSize:
        typeof parsed.fontSize === 'number' && parsed.fontSize >= 13 && parsed.fontSize <= 26
          ? parsed.fontSize
          : DEFAULT_SETTINGS.fontSize,
      lineNumbers: typeof parsed.lineNumbers === 'boolean' ? parsed.lineNumbers : DEFAULT_SETTINGS.lineNumbers,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: EditorSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // storage unavailable — keep the session working
  }
}
