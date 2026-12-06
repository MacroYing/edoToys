import type { RefObject } from 'react'
import { Download, Plus } from 'lucide-react'
import {
  GlassActionButton,
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassTabs,
} from '@/components/liquid-glass'
import { useFormatItems, type FormatAction } from '@/components/app/AppHeader'
import { useI18n } from '@/lib/i18n'
import type { AppSettings, ViewMode } from '@/lib/settings'
import type { Note } from '@/lib/store'
import type { EditorHandle } from '@/editor/MarkdownEditor'
import MarkdownEditor from '@/editor/MarkdownEditor'
import NoteTabs from '@/components/app/NoteTabs'
import ReadingView from '@/components/app/ReadingView'

type Props = {
  note: Note | null
  view: ViewMode
  settings: AppSettings
  notes: Note[]
  tabs: string[]
  activeId: string | null
  editorRef: RefObject<EditorHandle | null>
  onSelect: (id: string) => void
  onCloseTab: (id: string) => void
  onRenameTab: (note: Note) => void
  onNewNote: () => void
  onChange: (content: string) => void
  onToggleView: (view: ViewMode) => void
  onFormat: (action: FormatAction) => void
  onExport: () => Promise<void>
  onOpenWiki: (title: string) => void
}

export default function EditorPane({
  note,
  view,
  settings,
  notes,
  tabs,
  activeId,
  editorRef,
  onSelect,
  onCloseTab,
  onRenameTab,
  onNewNote,
  onChange,
  onToggleView,
  onFormat,
  onExport,
  onOpenWiki,
}: Props) {
  const { t } = useI18n()
  const formatItems = useFormatItems()

  if (!note) {
    return (
      <section className="grid min-h-0 min-w-0 grid-rows-[minmax(0,1fr)]">
        <div className="flex min-h-0 flex-col items-center justify-center gap-5 rounded-xl border border-line bg-panel px-8 text-center">
          <p className="max-w-sm text-[13px] leading-relaxed text-ink-3">{t('empty.text')}</p>
          <GlassButton
            material="tinted"
            size="md"
            className="bg-solid text-solid-ink"
            icon={<Plus className="size-4" />}
            onClick={onNewNote}
          >
            {t('common.newNote')}
          </GlassButton>
        </div>
      </section>
    )
  }

  return (
    <section className="grid min-h-0 min-w-0 grid-rows-[auto_auto_minmax(0,1fr)] gap-2">
      <NoteTabs
        tabs={tabs}
        notes={notes}
        activeId={activeId}
        onSelect={onSelect}
        onClose={onCloseTab}
        onRename={onRenameTab}
        onNewNote={onNewNote}
      />

      <div className="flex h-10 min-w-0 items-center gap-2">
        <GlassTabs
          options={[
            { value: 'write', label: t('view.write') },
            { value: 'read', label: t('view.read') },
          ]}
          value={view}
          onValueChange={(next) => {
            if (next === 'write' || next === 'read') onToggleView(next)
          }}
          aria-label={t('view.label')}
          size="sm"
        />

        <div className="hidden min-w-0 lg:block">
          <GlassButtonGroup aria-label={t('format.label')} size="sm">
            {formatItems.map((item) => (
              <GlassButtonGroupItem
                key={item.action}
                reveal={item.label}
                aria-label={item.label}
                disabled={view === 'read'}
                onClick={() => onFormat(item.action)}
              >
                {item.icon}
              </GlassButtonGroupItem>
            ))}
          </GlassButtonGroup>
        </div>

        <div className="flex-1" />

        <GlassActionButton
          material="tinted"
          size="sm"
          className="bg-solid text-solid-ink"
          icon={<Download className="size-3.5" />}
          pendingLabel={t('export.pending')}
          successLabel={t('export.success')}
          resetAfter={2600}
          onAction={onExport}
        >
          {t('export.button')}
        </GlassActionButton>
      </div>

      <div className="relative min-h-0 min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
        {view === 'write' ? (
          <MarkdownEditor
            key={note.id}
            ref={editorRef}
            doc={note.content}
            settings={settings}
            pageWidth={settings.pageWidth}
            placeholderLabel={t('editor.placeholder')}
            onChange={onChange}
            onOpenWiki={onOpenWiki}
          />
        ) : (
          <ReadingView
            content={note.content}
            pageWidth={settings.pageWidth}
            onOpenWiki={onOpenWiki}
          />
        )}
      </div>
    </section>
  )
}
