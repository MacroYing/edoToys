import { Plus, X } from 'lucide-react'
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
  const open = tabs
    .map((id) => notes.find((note) => note.id === id))
    .filter((note): note is Note => Boolean(note))

  return (
    <div className="flex h-12 min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.05] px-1.5">
      {open.map((note) => {
        const active = note.id === activeId
        return (
          <div
            key={note.id}
            className={cn(
              'group flex h-9 shrink-0 items-center gap-0.5 rounded-xl pl-3 pr-0.5 transition-colors',
              active
                ? 'bg-white/[0.13] text-white'
                : 'text-white/55 hover:bg-white/[0.06] hover:text-white/85',
            )}
          >
            <button
              type="button"
              onClick={() => onSelect(note.id)}
              onDoubleClick={() => {
                onSelect(note.id)
                onRename(note)
              }}
              className="max-w-[9.5rem] truncate text-[13px] font-medium"
              title={note.title}
            >
              {note.title}
            </button>
            <button
              type="button"
              aria-label={`Close ${note.title}`}
              onClick={() => onClose(note.id)}
              className="flex size-7 items-center justify-center rounded-lg text-white/30 transition-colors hover:bg-white/10 hover:text-white/80"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}
      <button
        type="button"
        aria-label="New note"
        onClick={onNewNote}
        className="ml-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl text-white/40 transition-colors hover:bg-white/10 hover:text-white/85"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}
