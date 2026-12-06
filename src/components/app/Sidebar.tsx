import { useMemo } from 'react'
import { FileText, HardDrive } from 'lucide-react'
import {
  GlassSearch,
  type GlassSearchItem,
  type GlassSearchLayer,
} from '@/components/liquid-glass/glass-search'
import { useI18n } from '@/lib/i18n'
import type { SortMode } from '@/lib/settings'
import type { Note } from '@/lib/store'
import { cn, firstLine, formatRelative } from '@/lib/utils'

type Props = {
  notes: Note[]
  activeId: string | null
  sort: SortMode
  onSelect: (id: string) => void
  className?: string
}

function snippet(note: Note): string {
  const text = note.content
    .split('\n')
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s?/, '')
        .replace(/^[-*+]\s+/, '')
        .replace(/^\d+\.\s+/, '')
        .replace(/`{3}.*`{3}/g, '')
        .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_m, target: string, label?: string) => label ?? target)
        .replace(/[*_`~]/g, '')
        .trim(),
    )
    .filter(Boolean)
  const joined = text.join(' · ')
  return joined.length > 96 ? `${joined.slice(0, 96)}…` : joined || firstLine(note.content)
}

export default function Sidebar({ notes, activeId, sort, onSelect, className }: Props) {
  const { t } = useI18n()

  const ordered = useMemo(() => {
    const list = [...notes]
    if (sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title))
    else if (sort === 'created') list.sort((a, b) => b.createdAt - a.createdAt)
    else list.sort((a, b) => b.updatedAt - a.updatedAt)
    return list
  }, [notes, sort])

  const layer = useMemo<GlassSearchLayer>(
    () => {
      const items: GlassSearchItem[] = ordered.map((note) => ({
        value: note.id,
        label: note.title,
        description: snippet(note),
        keywords: note.content.split(/\s+/).slice(0, 80),
      }))
      return { value: 'notes', label: t('sidebar.heading'), icon: <FileText className="size-4" />, items }
    },
    [ordered, t],
  )

  return (
    <aside
      className={cn(
        'min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-panel p-2.5',
        className,
      )}
    >
      <div className="flex items-baseline justify-between px-1.5 pb-1.5">
        <span className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-3">
          {t('sidebar.heading')}
        </span>
        <span className="text-[11px] text-ink-3">{t('sidebar.count', { count: notes.length })}</span>
      </div>

      <GlassSearch
        label={t('sidebar.searchLabel')}
        placeholder={t('sidebar.searchPlaceholder')}
        layers={[layer]}
        material="tinted"
        className="w-full bg-white/70 dark:bg-white/[0.07]"
        empty={t('sidebar.searchEmpty')}
        onAction={(item) => onSelect(item.value)}
      />

      <div className="-mr-1 mt-2 flex-1 space-y-px overflow-y-auto pr-1">
        {ordered.length === 0 ? (
          <p className="px-2 py-3 text-[12px] leading-relaxed text-ink-3">{t('empty.text')}</p>
        ) : (
          ordered.map((note) => {
            const active = note.id === activeId
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => onSelect(note.id)}
                className={cn(
                  'w-full rounded-lg px-2.5 py-1.5 text-left transition-colors',
                  active ? 'bg-active' : 'hover:bg-hover',
                )}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={cn(
                      'truncate text-[13px]',
                      active ? 'font-medium text-ink' : 'text-ink-2',
                    )}
                  >
                    {note.title}
                  </span>
                  <span className="shrink-0 text-[10px] text-ink-3">
                    {formatRelative(note.updatedAt)}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-ink-3">
                  {snippet(note)}
                </p>
              </button>
            )
          })
        )}
      </div>

      <div className="mt-1.5 flex items-center gap-1.5 border-t border-line px-1.5 pt-2 text-[10.5px] text-ink-3">
        <HardDrive className="size-3" />
        <span>{t('sidebar.localVault')}</span>
        <span className="ml-auto">{t('sidebar.autosaved')}</span>
      </div>
    </aside>
  )
}
