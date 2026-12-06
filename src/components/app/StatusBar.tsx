import { Cloud, FileText } from 'lucide-react'
import type { Note } from '@/lib/store'
import { countWords, formatClock, formatRelative, readingMinutes } from '@/lib/utils'

type Props = {
  note: Note | null
  savedAt: number | null
}

export default function StatusBar({ note, savedAt }: Props) {
  return (
    <footer className="flex h-9 shrink-0 items-center gap-3 px-4 text-[11px] text-white/30">
      {note ? (
        <>
          <span className="flex items-center gap-1.5">
            <FileText className="size-3" />
            {countWords(note.content).toLocaleString()} words
          </span>
          <span className="hidden sm:inline">{readingMinutes(countWords(note.content))} min read</span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">Edited {formatRelative(note.updatedAt)}</span>
          <span className="ml-auto flex items-center gap-1.5">
            <Cloud className="size-3" />
            {savedAt ? `Saved locally at ${formatClock(savedAt)}` : 'Saving locally…'}
          </span>
        </>
      ) : (
        <span className="flex items-center gap-1.5">
          <FileText className="size-3" />
          No note is open
        </span>
      )}
    </footer>
  )
}
