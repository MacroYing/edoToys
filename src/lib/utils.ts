export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return base || 'section'
}

export function countWords(text: string): number {
  const plain = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, label?: string) => label ?? target)
    .replace(/[#>*_~\-]+/g, ' ')
  const matches = plain.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)
  if (!matches) return 0
  // CJK text has no spaces between "words": treat every CJK glyph as a unit.
  let cjk = 0
  for (let index = 0; index < plain.length; index += 1) {
    if (/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3040-\u30ff\uac00-\ud7af]/.test(plain[index])) {
      cjk += 1
    }
  }
  return matches.length + cjk
}

export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 220))
}

let locale = 'en-US'

export function setLocale(next: string): void {
  locale = next || 'en-US'
}

export function getLocale(): string {
  return locale
}

const relativeCache = new Map<string, Intl.RelativeTimeFormat>()

function relativeFormatter(): Intl.RelativeTimeFormat {
  const key = locale
  let formatter = relativeCache.get(key)
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(key, { numeric: 'auto' })
    relativeCache.set(key, formatter)
  }
  return formatter
}

export function formatClock(ts: number): string {
  return new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelative(ts: number): string {
  const diff = Date.now() - ts
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (diff < minute) return locale.startsWith('zh') ? '刚刚' : 'just now'
  const format = relativeFormatter()
  if (diff < hour) return format.format(-Math.round(diff / minute), 'minute')
  if (diff < day) return format.format(-Math.round(diff / hour), 'hour')
  if (diff < 7 * day) return format.format(-Math.round(diff / day), 'day')
  return new Date(ts).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
}

export function formatBytes(bytes: number): number {
  return Math.max(1, Math.round(bytes / 1024))
}

export function firstLine(text: string): string {
  const line = text
    .split('\n')
    .map((l) => l.replace(/^#{1,6}\s+/, '').trim())
    .find((l) => l.length > 0)
  return line ?? ''
}

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}
