import { CornerDownRight, Link2 } from 'lucide-react'
import { useI18n } from '@/lib/i18n'
import type { Note } from '@/lib/store'
import type { Heading } from '@/lib/markdown'
import { cn, countWords, formatDateTime } from '@/lib/utils'

type Props = {
  headings: Heading[]
  backlinks: Note[]
  note: Note | null
  onHeadingClick: (heading: Heading) => void
  onOpenNote: (id: string) => void
  className?: string
}

export default function Inspector({
  headings,
  backlinks,
  note,
  onHeadingClick,
  onOpenNote,
  className,
}: Props) {
  const { t } = useI18n()

  return (
    <aside
      className={cn(
        'min-h-0 flex-col overflow-hidden rounded-xl border border-line bg-panel p-2.5',
        className,
      )}
    >
      <div className="-mr-1 flex-1 space-y-5 overflow-y-auto pr-1">
        <section>
          <h2 className="px-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-3">
            {t('inspector.outline')}
          </h2>
          <div className="mt-1 space-y-px">
            {headings.length === 0 ? (
              <p className="px-1 py-1 text-[11.5px] leading-relaxed text-ink-3">
                {note ? t('inspector.noHeadings') : t('inspector.openOutline')}
              </p>
            ) : (
              headings.map((heading) => (
                <button
                  key={heading.id}
                  type="button"
                  onClick={() => onHeadingClick(heading)}
                  style={{ paddingLeft: `${6 + (heading.level - 1) * 11}px` }}
                  className="flex w-full items-center gap-1.5 rounded-md py-1 pr-2 text-left text-[12px] text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                >
                  <CornerDownRight className="size-2.5 shrink-0 text-ink-3" />
                  <span className="truncate">{heading.text}</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section>
          <h2 className="flex items-center gap-1.5 px-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-3">
            {t('inspector.backlinks')}
            <span className="font-normal">{backlinks.length}</span>
          </h2>
          <div className="mt-1 space-y-px">
            {backlinks.length === 0 ? (
              <p className="px-1 py-1 text-[11.5px] leading-relaxed text-ink-3">
                {t('inspector.noBacklinks', { title: note?.title ?? '…' })}
              </p>
            ) : (
              backlinks.map((source) => (
                <button
                  key={source.id}
                  type="button"
                  onClick={() => onOpenNote(source.id)}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-[12px] text-ink-2 transition-colors hover:bg-hover hover:text-ink"
                >
                  <Link2 className="size-2.5 shrink-0 text-ink-3" />
                  <span className="truncate">{source.title}</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section>
          <h2 className="px-1 text-[10.5px] font-medium uppercase tracking-[0.14em] text-ink-3">
            {t('inspector.noteInfo')}
          </h2>
          <dl className="mt-1 space-y-1 px-1 text-[11.5px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">{t('inspector.words')}</dt>
              <dd className="text-ink-2">{note ? countWords(note.content) : 0}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">{t('inspector.characters')}</dt>
              <dd className="text-ink-2">{note ? note.content.length : 0}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">{t('inspector.created')}</dt>
              <dd className="text-right text-ink-2">{note ? formatDateTime(note.createdAt) : '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-ink-3">{t('inspector.updated')}</dt>
              <dd className="text-right text-ink-2">{note ? formatDateTime(note.updatedAt) : '—'}</dd>
            </div>
          </dl>
        </section>
      </div>
    </aside>
  )
}
