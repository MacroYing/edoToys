import { Plus, X } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import type { Note } from '@/lib/store'
import { cn } from '@/lib/utils'

type Props = {
  tabs: string[]
  notes: Note[]
  activeId: string | null
  onSelect: (id: string) => void
  onClose: (id: string) => void
  onRename: (note: Note) => void
  onNewNote: () => void
}

export default function NoteTabs({ tabs, notes, activeId, onSelect, onClose, onRename, onNewNote }: Props) {
  const { t } = useI18n()
  const open = tabs
    .map((id) => notes.find((note) => note.id === id))
    .filter((note): note is Note => Boolean(note))

  return (
    <div className="flex h-10 min-w-0 items-center gap-0.5 overflow-x-auto rounded-xl border border-line bg-panel px-1">
      {open.map((note) => {
        const active = note.id === activeId
        return (
          <div
            key={note.id}
            className={cn(
              'group flex h-7 shrink-0 items-center gap-0.5 rounded-lg pr-0.5 pl-2.5 transition-colors',
              active ? 'bg-active text-ink' : 'text-ink-2 hover:bg-hover hover:text-ink',
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(note.id)}
              onDoubleClick={() => {
                onSelect(note.id)
                onRename(note)
              }}
              className="max-w-[9.5rem] truncate text-[12.5px]"
              title={note.title}
            >
              {note.title}
            </button>
            <button
              type="button"
              aria-label={t('tabs.close', { title: note.title })}
              onClick={() => onClose(note.id)}
              className="flex size-6 items-center justify-center rounded-md text-ink-3 transition-colors hover:bg-hover hover:text-ink"
            >
              <X className="size-3" />
            </button>
          </div>
        )
      })}
      <button
        type="button"
        aria-label={t('tabs.new')}
        onClick={onNewNote}
        className="ml-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg text-ink-3 transition-colors hover:bg-hover hover:text-ink"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}
