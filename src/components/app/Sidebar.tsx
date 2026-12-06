import { useMemo } from 'react'
import { FileText, HardDrive } from 'lucide-react'
import {
  GlassSearch,
  type GlassSearchItem,
  type GlassSearchLayer,
} from '@/components/liquid-glass/glass-search'
import type { Note } from '@/lib/store'
import { cn, firstLine, formatRelative } from '@/lib/utils'

type Props = {
  notes: Note[]
  activeId: string | null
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

export default function Sidebar({ notes, activeId, onSelect, className }: Props) {
  const layer = useMemo<GlassSearchLayer>(() => {
    const items: GlassSearchItem[] = notes.map((note) => ({
      value: note.id,
      label: note.title,
      description: snippet(note),
      keywords: note.content.split(/\s+/).slice(0, 80),
    }))
    return { value: 'notes', label: 'Notes', icon: <FileText className="size-4" />, items }
  }, [notes])

  return (
    <aside
      className={cn(
        'min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] p-3',
        className,
      )}
    >
      <div className="flex items-baseline justify-between px-1 pb-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">Vault</span>
        <span className="text-[11px] text-white/30">
          {notes.length} {notes.length === 1 ? 'note' : 'notes'}
        </span>
      </div>

      <GlassSearch
        label="Search notes"
        placeholder="Search notes"
        layers={[layer]}
        material="tinted"
        className="w-full bg-white/[0.09]"
        empty="No note matches that."
        onAction={(item) => onSelect(item.value)}
      />

      <div className="-mr-1 mt-2.5 flex-1 space-y-0.5 overflow-y-auto pr-1">
        {notes.map((note) => {
          const active = note.id === activeId
          return (
            <button
              key={note.id}
              type="button"
              onClick={() => onSelect(note.id)}
              className={cn(
                'w-full rounded-xl px-2.5 py-2 text-left transition-colors',
                active ? 'bg-white/[0.11]' : 'hover:bg-white/[0.055]',
              )}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span
                  className={cn(
                    'truncate text-[13px] font-medium',
                    active ? 'text-white' : 'text-white/80',
                  )}
                >
                  {note.title}
                </span>
                <span className="shrink-0 text-[10px] text-white/25">
                  {formatRelative(note.updatedAt)}
                </span>
              </div>
              <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-white/35">
                {snippet(note)}
              </p>
            </button>
          )
        })}
      </div>

      <div className="mt-2 flex items-center gap-1.5 border-t border-white/[0.06] px-1 pt-2 text-[10.5px] text-white/30">
        <HardDrive className="size-3" />
        <span>Local vault · autosaved</span>
      </div>
    </aside>
  )
}
