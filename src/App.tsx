import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast'
import AppHeader, { type FormatAction } from '@/components/app/AppHeader'
import EditorPane from '@/components/app/EditorPane'
import Inspector from '@/components/app/Inspector'
import Scene from '@/components/app/Scene'
import Sidebar from '@/components/app/Sidebar'
import StatusBar from '@/components/app/StatusBar'
import {
  AboutDialog,
  ConfirmAlert,
  RenameDialog,
  SettingsDialog,
} from '@/components/app/Dialogs'
import { useVault, type Note } from '@/lib/store'
import type { EditorHandle } from '@/editor/MarkdownEditor'
import { extractHeadings, type Heading } from '@/lib/markdown'
import {
  applyLanguage,
  applyTheme,
  loadSettings,
  resolveLanguage,
  resolveTheme,
  saveSettings,
  type AppSettings,
  type ResolvedTheme,
  type ViewMode,
} from '@/lib/settings'
import { I18nProvider, useI18n } from '@/lib/i18n'
import { slugify } from '@/lib/utils'

const VAULT_KEY = 'liquid-notes.vault.v2'

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings())
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light',
  )

  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event: MediaQueryListEvent) => setSystemTheme(event.matches ? 'dark' : 'light')
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const resolvedTheme: ResolvedTheme = settings.theme === 'system' ? systemTheme : settings.theme
  const resolvedLanguage = resolveLanguage(settings.language)

  useEffect(() => {
    applyTheme(resolvedTheme)
  }, [resolvedTheme])

  useEffect(() => {
    applyLanguage(resolvedLanguage)
  }, [resolvedLanguage])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((current) => ({ ...current, ...patch }))
  }, [])

  return (
    <I18nProvider lang={resolvedLanguage}>
      <Workspace
        settings={settings}
        resolvedTheme={resolvedTheme}
        onSettingsChange={updateSettings}
      />
    </I18nProvider>
  )
}

type WorkspaceProps = {
  settings: AppSettings
  resolvedTheme: ResolvedTheme
  onSettingsChange: (patch: Partial<AppSettings>) => void
}

function Workspace({ settings, resolvedTheme, onSettingsChange }: WorkspaceProps) {
  const { t, lang } = useI18n()
  const vault = useVault(lang)
  const { activeNote } = vault

  const [view, setView] = useState<ViewMode>(settings.defaultView)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  const editorRef = useRef<EditorHandle | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    document.title = activeNote ? `${activeNote.title} — ${t('app.title')}` : t('app.title')
  }, [activeNote, t])

  useEffect(() => {
    if (!sidebarOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sidebarOpen])

  const headings = useMemo<Heading[]>(
    () => (activeNote ? extractHeadings(activeNote.content) : []),
    [activeNote],
  )

  const storageKb = useMemo(() => {
    try {
      const raw = localStorage.getItem(VAULT_KEY) ?? ''
      return Math.max(1, Math.round((raw.length + 1024) / 1024))
    } catch {
      return 1
    }
  }, [vault.savedAt, vault.notes.length])

  const openNote = useCallback(
    (id: string) => {
      vault.openNote(id)
      setSidebarOpen(false)
    },
    [vault],
  )

  function newNote() {
    vault.newNote(t('note.untitled'))
    setView('write')
    setSidebarOpen(false)
    window.requestAnimationFrame(() => editorRef.current?.focus())
  }

  function openWiki(title: string) {
    const clean = title.trim().replace(/\.md$/i, '')
    if (!clean) return
    const existing = vault.notes.find((note) => note.title.toLowerCase() === clean.toLowerCase())
    if (existing) {
      openNote(existing.id)
      return
    }
    vault.createNote(clean)
    setView('write')
    toast(t('toast.created', { title: clean }))
  }

  function toggleView(next?: ViewMode) {
    const target = next ?? (view === 'write' ? 'read' : 'write')
    if (!activeNote && target === 'read') return
    setView(target)
  }

  function applyFormat(action: FormatAction) {
    const editor = editorRef.current
    if (!editor || view !== 'write') return
    switch (action) {
      case 'bold':
        editor.wrap('**')
        break
      case 'italic':
        editor.wrap('*')
        break
      case 'strike':
        editor.wrap('~~')
        break
      case 'code':
        editor.wrap('`')
        break
      case 'link':
        editor.wrap('[', '](https://)')
        break
      case 'h1':
        editor.prefix('# ')
        break
      case 'h2':
        editor.prefix('## ')
        break
      case 'bullet':
        editor.prefix('- ')
        break
      case 'ordered':
        editor.prefix('1. ')
        break
      case 'quote':
        editor.prefix('> ')
        break
      case 'task':
        editor.prefix('- [ ] ')
        break
    }
    editor.focus()
  }

  function download(filename: string, text: string, type: string) {
    const blob = new Blob([text], { type })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  async function exportActive() {
    if (!activeNote) return
    const text = `# ${activeNote.title}\n\n${activeNote.content}`
    download(`${slugify(activeNote.title) || 'note'}.md`, text, 'text/markdown;charset=utf-8')
    await new Promise((resolve) => window.setTimeout(resolve, 550))
  }

  function exportBackup() {
    let parsed: unknown = null
    try {
      const raw = localStorage.getItem(VAULT_KEY)
      parsed = raw ? JSON.parse(raw) : null
    } catch {
      parsed = null
    }
    const date = new Date()
    const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
      date.getDate(),
    ).padStart(2, '0')}`
    download(
      `liquid-notes-backup-${stamp}.json`,
      JSON.stringify({ app: 'liquid-notes', exportedAt: date.toISOString(), settings, vault: parsed }, null, 2),
      'application/json',
    )
    toast.success(t('toast.backup'))
  }

  async function importFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const count = await vault.importFiles(files)
    if (count > 0) toast.success(t('toast.imported', { count }))
    else toast.error(t('toast.noMarkdown'))
  }

  const renameTarget = renameId ? (vault.notes.find((note) => note.id === renameId) ?? null) : null

  function deleteActiveNote() {
    if (!activeNote) return
    vault.deleteNote(activeNote.id)
    toast(t('toast.deleted'))
  }

  function requestDelete() {
    if (!activeNote) return
    if (settings.confirmDelete) setDeleteOpen(true)
    else deleteActiveNote()
  }

  function requestClearAll() {
    setSettingsOpen(false)
    setClearOpen(true)
  }

  const actionsRef = useRef({ newNote, toggleView, openSettings: () => setSettingsOpen(true) })
  actionsRef.current = { newNote, toggleView, openSettings: () => setSettingsOpen(true) }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const mod = event.metaKey || event.ctrlKey
      if (!mod || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'n') {
        event.preventDefault()
        actionsRef.current.newNote()
      } else if (key === 'e') {
        event.preventDefault()
        actionsRef.current.toggleView()
      } else if (key === 's') {
        event.preventDefault()
        toast.success(t('toast.saved'))
      } else if (key === ',') {
        event.preventDefault()
        actionsRef.current.openSettings()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [t])

  function scrollToHeading(heading: Heading) {
    if (view === 'write') {
      editorRef.current?.scrollToLine(heading.line)
      editorRef.current?.focus()
      return
    }
    document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function handleEditorChange(content: string) {
    if (!activeNote) return
    vault.updateContent(activeNote.id, content)
  }

  const tabNotes = vault.tabs
    .map((id) => vault.notes.find((note) => note.id === id))
    .filter((note): note is Note => Boolean(note))

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <Scene />

      <div className="relative z-10 grid h-dvh w-full min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <AppHeader
          activeTitle={activeNote?.title ?? null}
          view={view}
          hasNote={Boolean(activeNote)}
          theme={resolvedTheme}
          onOpenSidebar={() => setSidebarOpen(true)}
          onNewNote={newNote}
          onRename={() => activeNote && setRenameId(activeNote.id)}
          onDuplicate={() => activeNote && vault.duplicateNote(activeNote.id, t('note.copySuffix'))}
          onDelete={requestDelete}
          onImportClick={() => fileInputRef.current?.click()}
          onExport={() => void exportActive()}
          onToggleView={() => toggleView()}
          onToggleTheme={() =>
            onSettingsChange({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })
          }
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onFormat={applyFormat}
        />

        <main className="grid min-h-0 min-w-0 grid-cols-1 gap-2 px-2.5 pb-2 sm:px-3 lg:grid-cols-[264px_minmax(0,1fr)] xl:grid-cols-[264px_minmax(0,1fr)_272px]">
          <Sidebar
            notes={vault.sortedNotes}
            activeId={vault.activeId}
            sort={settings.sortNotes}
            onSelect={openNote}
            className="hidden lg:flex"
          />

          <EditorPane
            note={activeNote}
            view={view}
            settings={settings}
            notes={vault.notes}
            tabs={vault.tabs}
            activeId={vault.activeId}
            editorRef={editorRef}
            onSelect={openNote}
            onCloseTab={vault.closeTab}
            onRenameTab={(note) => setRenameId(note.id)}
            onNewNote={newNote}
            onChange={handleEditorChange}
            onToggleView={toggleView}
            onFormat={applyFormat}
            onExport={exportActive}
            onOpenWiki={openWiki}
          />

          <Inspector
            headings={headings}
            backlinks={vault.backlinks}
            note={activeNote}
            onHeadingClick={scrollToHeading}
            onOpenNote={openNote}
            className="hidden xl:flex"
          />
        </main>

        <StatusBar note={activeNote} savedAt={vault.savedAt} />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t('sidebar.heading')}
            className="absolute inset-0 cursor-default bg-black/40 backdrop-blur-[2px] dark:bg-black/60"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] p-2.5">
            <Sidebar
              notes={vault.sortedNotes}
              activeId={vault.activeId}
              sort={settings.sortNotes}
              onSelect={openNote}
              className="flex w-full bg-panel backdrop-blur-2xl"
            />
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        className="hidden"
        onChange={(event) => {
          void importFiles(event.target.files)
          event.target.value = ''
        }}
      />

      <RenameDialog
        open={Boolean(renameTarget)}
        initialTitle={renameTarget?.title ?? ''}
        onOpenChange={(open) => {
          if (!open) setRenameId(null)
        }}
        onRename={(title) => {
          if (renameTarget) vault.renameNote(renameTarget.id, title)
        }}
      />

      <ConfirmAlert
        open={deleteOpen}
        title={t('delete.title', { title: activeNote?.title ?? '' })}
        description={t('delete.desc')}
        confirmLabel={t('common.delete')}
        onOpenChange={setDeleteOpen}
        onConfirm={deleteActiveNote}
      />

      <ConfirmAlert
        open={clearOpen}
        title={t('settings.clearTitle')}
        description={t('settings.clearDesc')}
        confirmLabel={t('settings.clearAction')}
        onOpenChange={setClearOpen}
        onConfirm={() => {
          vault.clearAll()
          toast(t('toast.cleared'))
        }}
      />

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        storageKb={storageKb}
        onOpenChange={setSettingsOpen}
        onSettingsChange={onSettingsChange}
        onExportBackup={exportBackup}
        onImportClick={() => fileInputRef.current?.click()}
        onRequestClearAll={requestClearAll}
      />

      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />

      <GlassToaster />
    </div>
  )
}
