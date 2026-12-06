import { Cloud, FileText } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import type { Note } from '@/lib/store'
import { countWords, formatClock, formatRelative, readingMinutes } from '@/lib/utils'

type Props = {
  note: Note | null
  savedAt: number | null
}

export default function StatusBar({ note, savedAt }: Props) {
  const { t } = useI18n()

  return (
    <footer className="flex h-8 shrink-0 items-center gap-2.5 border-t border-line px-3 text-[10.5px] text-ink-3 sm:px-5">
      {note ? (
        <>
          <span className="flex items-center gap-1.5">
            <FileText className="size-3" />
            {t('status.words', { count: countWords(note.content).toLocaleString() })}
          </span>
          <span className="hidden sm:inline">
            {t('status.minRead', { count: readingMinutes(countWords(note.content)) })}
          </span>
          <span className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">
            {t('status.edited', { when: formatRelative(note.updatedAt) })}
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <Cloud className="size-3" />
            {savedAt ? t('status.savedAt', { time: formatClock(savedAt) }) : t('status.saving')}
          </span>
        </>
      ) : (
        <span className="flex items-center gap-1.5">
          <FileText className="size-3" />
          {t('status.noNote')}
        </span>
      )}
    </footer>
  )
}
