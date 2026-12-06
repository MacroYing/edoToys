import { CornerDownRight, Link2 } from 'lucide-react'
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
  return (
    <aside
      className={cn(
        'min-h-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.045] p-3',
        className,
      )}
    >
      <div className="-mr-1 flex-1 space-y-5 overflow-y-auto pr-1">
        <section>
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Outline
          </h2>
          <div className="mt-1.5 space-y-0.5">
            {headings.length === 0 ? (
              <p className="px-1 text-[12px] text-white/30">
                {note ? 'No headings in this note yet.' : 'Open a note to see its outline.'}
              </p>
            ) : (
              headings.map((heading) => (
                <button
                  key={heading.id}
                  type="button"
                  onClick={() => onHeadingClick(heading)}
                  style={{ paddingLeft: `${8 + (heading.level - 1) * 12}px` }}
                  className="flex w-full items-center gap-1.5 rounded-lg py-1.5 pr-2 text-left text-[12.5px] text-white/55 transition-colors hover:bg-white/[0.06] hover:text-white/90"
                >
                  <CornerDownRight className="size-3 shrink-0 text-white/25" />
                  <span className="truncate">{heading.text}</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section>
          <h2 className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Backlinks
            <span className="font-normal text-white/25">{backlinks.length}</span>
          </h2>
          <div className="mt-1.5 space-y-0.5">
            {backlinks.length === 0 ? (
              <p className="px-1 text-[12px] text-white/30">
                No notes link here yet. Type <span className="text-white/45">[[{note?.title ?? 'Note'}]]</span>{' '}
                in another note.
              </p>
            ) : (
              backlinks.map((source) => (
                <button
                  key={source.id}
                  type="button"
                  onClick={() => onOpenNote(source.id)}
                  className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] text-white/60 transition-colors hover:bg-white/[0.06] hover:text-white/90"
                >
                  <Link2 className="size-3 shrink-0 text-white/25" />
                  <span className="truncate">{source.title}</span>
                </button>
              ))
            )}
          </div>
        </section>

        <section>
          <h2 className="px-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Note info
          </h2>
          <dl className="mt-1.5 space-y-1 px-1 text-[12px]">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-white/35">Words</dt>
              <dd className="text-white/70">{note ? countWords(note.content) : 0}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-white/35">Characters</dt>
              <dd className="text-white/70">{note ? note.content.length : 0}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-white/35">Created</dt>
              <dd className="text-right text-white/70">{note ? formatDateTime(note.createdAt) : '—'}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-white/35">Updated</dt>
              <dd className="text-right text-white/70">{note ? formatDateTime(note.updatedAt) : '—'}</dd>
            </div>
          </dl>
        </section>
      </div>
    </aside>
  )
}
