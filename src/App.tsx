import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '@/components/liquid-glass/glass-toast'
import AppHeader, { type FormatAction } from '@/components/app/AppHeader'
import EditorPane, { type ViewMode } from '@/components/app/EditorPane'
import Inspector from '@/components/app/Inspector'
import Scene from '@/components/app/Scene'
import Sidebar from '@/components/app/Sidebar'
import StatusBar from '@/components/app/StatusBar'
import { AboutDialog, DeleteAlert, RenameDialog, SettingsDialog } from '@/components/app/Dialogs'
import { useVault, type Note } from '@/lib/store'
import type { EditorHandle, EditorSettings } from '@/editor/MarkdownEditor'
import { extractHeadings, type Heading } from '@/lib/markdown'
import { loadSettings, saveSettings } from '@/lib/settings'
import { slugify } from '@/lib/utils'

export default function App() {
  const vault = useVault()
  const { activeNote } = vault

  const [view, setView] = useState<ViewMode>('write')
  const [settings, setSettings] = useState<EditorSettings>(() => loadSettings())
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [aboutOpen, setAboutOpen] = useState(false)

  const editorRef = useRef<EditorHandle | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    document.title = activeNote ? `${activeNote.title} — Liquid Notes` : 'Liquid Notes'
  }, [activeNote])

  const headings = useMemo<Heading[]>(
    () => (activeNote ? extractHeadings(activeNote.content) : []),
    [activeNote],
  )

  const openNote = useCallback(
    (id: string) => {
      vault.openNote(id)
      setSidebarOpen(false)
    },
    [vault],
  )

  function newNote() {
    vault.newNote()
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
    toast(`Created “${clean}”`)
  }

  function toggleView(next?: ViewMode) {
    const target = next ?? (view === 'write' ? 'read' : 'write')
    if (!activeNote && target === 'read') return
    setView(target)
  }

  function setViewMode(next: ViewMode) {
    toggleView(next)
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

  async function exportActive() {
    if (!activeNote) return
    const text = `# ${activeNote.title}\n\n${activeNote.content}`
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${slugify(activeNote.title) || 'note'}.md`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    await new Promise((resolve) => window.setTimeout(resolve, 550))
  }

  async function importFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const count = await vault.importFiles(files)
    if (count > 0) toast.success(`${count} ${count === 1 ? 'note' : 'notes'} imported`)
    else toast.error('No markdown files in that selection')
  }

  const renameTarget = renameId ? vault.notes.find((note) => note.id === renameId) ?? null : null

  function confirmDelete() {
    if (!activeNote) return
    vault.deleteNote(activeNote.id)
    setDeleteOpen(false)
    toast('Note deleted')
  }

  const actionsRef = useRef({ newNote, toggleView })
  actionsRef.current = { newNote, toggleView }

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
        toast.success('Saved locally')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  function updateSettings(patch: Partial<EditorSettings>) {
    setSettings((current) => ({ ...current, ...patch }))
  }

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
          onOpenSidebar={() => setSidebarOpen(true)}
          onNewNote={newNote}
          onRename={() => activeNote && setRenameId(activeNote.id)}
          onDuplicate={() => activeNote && vault.duplicateNote(activeNote.id)}
          onDelete={() => setDeleteOpen(true)}
          onImportClick={() => fileInputRef.current?.click()}
          onExport={() => void exportActive()}
          onToggleView={() => toggleView()}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenAbout={() => setAboutOpen(true)}
          onFormat={applyFormat}
        />

        <main className="grid min-h-0 min-w-0 grid-cols-1 gap-3 px-3 pb-2 sm:px-4 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_300px]">
          <Sidebar
            notes={vault.sortedNotes}
            activeId={vault.activeId}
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
            onToggleView={setViewMode}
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
            aria-label="Close the note list"
            className="absolute inset-0 cursor-default bg-black/55 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[320px] max-w-[86vw] p-3">
            <Sidebar
              notes={vault.sortedNotes}
              activeId={vault.activeId}
              onSelect={openNote}
              className="flex w-full bg-[#0b0e1a]/95 backdrop-blur-xl"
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

      <DeleteAlert
        open={deleteOpen}
        title={activeNote?.title ?? ''}
        onOpenChange={setDeleteOpen}
        onConfirm={confirmDelete}
      />

      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onOpenChange={setSettingsOpen}
        onSettingsChange={updateSettings}
      />

      <AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />
    </div>
  )
}
