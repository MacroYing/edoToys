import { useEffect, useMemo, useState } from 'react'
import { seedNotes } from './seed'
import type { ResolvedLanguage } from './settings'
import { uid } from './utils'

export type Note = {
  id: string
  title: string
  content: string
  createdAt: number
  updatedAt: number
}

type VaultState = {
  notes: Note[]
  activeId: string | null
  tabs: string[]
}

const KEY = 'liquid-notes.vault.v2'

function isNote(value: unknown): value is Note {
  if (!value || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.content === 'string' &&
    typeof v.createdAt === 'number' &&
    typeof v.updatedAt === 'number'
  )
}

function initialState(lang: ResolvedLanguage): VaultState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<VaultState> | null
      if (parsed && Array.isArray(parsed.notes)) {
        const notes = parsed.notes.filter(isNote).map((note) => ({ ...note }))
        if (notes.length > 0) {
          const tabs = (Array.isArray(parsed.tabs) ? parsed.tabs : []).filter((id) =>
            notes.some((note) => note.id === id),
          )
          const activeId =
            typeof parsed.activeId === 'string' && notes.some((note) => note.id === parsed.activeId)
              ? parsed.activeId
              : (tabs[0] ?? notes[0].id)
          return {
            notes,
            tabs: tabs.length > 0 ? tabs : [activeId],
            activeId,
          }
        }
      }
    }
  } catch {
    // ignore corrupt storage and fall back to the seed vault
  }
  const notes = seedNotes(lang).map((note) => ({ ...note }))
  return {
    notes,
    tabs: notes.slice(0, 2).map((note) => note.id),
    activeId: notes[0].id,
  }
}

function uniqueTitle(title: string, notes: Note[], excludeId?: string): string {
  const base = title.trim() || 'Untitled note'
  const taken = new Set(
    notes.filter((note) => note.id !== excludeId).map((note) => note.title.toLowerCase()),
  )
  if (!taken.has(base.toLowerCase())) return base
  let index = 2
  while (taken.has(`${base} ${index}`.toLowerCase())) index += 1
  return `${base} ${index}`
}

export function newNoteId(): string {
  return uid()
}

export function makeNote(title: string, content = ''): Note {
  const time = Date.now()
  return { id: uid(), title, content, createdAt: time, updatedAt: time }
}

export function useVault(lang: ResolvedLanguage) {
  const [state, setState] = useState<VaultState>(() => initialState(lang))
  const [savedAt, setSavedAt] = useState<number>(() => Date.now())

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state))
        setSavedAt(Date.now())
      } catch {
        // storage full or unavailable — the session still works in memory
      }
    }, 300)
    return () => window.clearTimeout(timer)
  }, [state])

  const activeNote = state.notes.find((note) => note.id === state.activeId) ?? null
  const sortedNotes = useMemo(
    () => [...state.notes].sort((a, b) => b.updatedAt - a.updatedAt),
    [state.notes],
  )

  function openNote(id: string) {
    setState((prev) => {
      if (!prev.notes.some((note) => note.id === id)) return prev
      const tabs = prev.tabs.includes(id) ? prev.tabs : [...prev.tabs, id].slice(-9)
      return { ...prev, activeId: id, tabs }
    })
  }

  function closeTab(id: string) {
    setState((prev) => {
      const tabs = prev.tabs.filter((tab) => tab !== id)
      if (prev.activeId !== id) return { ...prev, tabs }
      const fallback = tabs[tabs.length - 1] ?? prev.notes.find((note) => note.id !== id)?.id ?? null
      return { ...prev, tabs, activeId: fallback }
    })
  }

  function newNote(title = 'Untitled note', content = ''): string {
    const note = makeNote(title, content)
    setState((prev) => {
      const unique = uniqueTitle(note.title, prev.notes)
      const created = { ...note, title: unique }
      return {
        notes: [...prev.notes, created],
        activeId: created.id,
        tabs: [...prev.tabs, created.id].slice(-9),
      }
    })
    return note.id
  }

  function createNote(title: string, content = ''): string {
    return newNote(title, content)
  }

  function renameNote(id: string, title: string) {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((note) =>
        note.id === id
          ? { ...note, title: uniqueTitle(title, prev.notes, id), updatedAt: Date.now() }
          : note,
      ),
    }))
  }

  function duplicateNote(id: string, copySuffix = 'copy') {
    const source = state.notes.find((note) => note.id === id)
    if (!source) return
    setState((prev) => {
      const copy: Note = {
        ...source,
        id: uid(),
        title: uniqueTitle(`${source.title} ${copySuffix}`, prev.notes),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      return {
        notes: [...prev.notes, copy],
        activeId: copy.id,
        tabs: [...prev.tabs, copy.id].slice(-9),
      }
    })
  }

  function deleteNote(id: string) {
    setState((prev) => {
      const notes = prev.notes.filter((note) => note.id !== id)
      const tabs = prev.tabs.filter((tab) => tab !== id)
      const activeId =
        prev.activeId === id
          ? (tabs[tabs.length - 1] ?? notes[0]?.id ?? null)
          : prev.activeId
      return { notes, tabs, activeId }
    })
  }

  function clearAll() {
    setState({ notes: [], activeId: null, tabs: [] })
  }

  function updateContent(id: string, content: string) {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((note) =>
        note.id === id ? { ...note, content, updatedAt: Date.now() } : note,
      ),
    }))
  }

  async function importFiles(files: FileList | File[]) {
    const loaded: Note[] = []
    for (const file of Array.from(files)) {
      if (!file.name.match(/\.(md|markdown|txt)$/i)) continue
      const text = await file.text()
      const title = file.name.replace(/\.(md|markdown|txt)$/i, '')
      loaded.push(makeNote(title, text))
    }
    if (loaded.length === 0) return 0
    setState((prev) => {
      const notes = [...prev.notes]
      for (const note of loaded) {
        notes.push({ ...note, title: uniqueTitle(note.title, notes) })
      }
      const first = loaded[0]
      return {
        notes,
        activeId: first.id,
        tabs: [...prev.tabs, ...loaded.map((note) => note.id)].slice(-9),
      }
    })
    return loaded.length
  }

  const backlinks = useMemo(() => {
    if (!activeNote) return []
    const escaped = activeNote.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`\\[\\[\\s*${escaped}\\s*(?:\\|[^\\]]*)?\\]\\]`, 'i')
    return state.notes.filter((note) => note.id !== activeNote.id && pattern.test(note.content))
  }, [activeNote, state.notes])

  return {
    notes: state.notes,
    sortedNotes,
    activeNote,
    activeId: state.activeId,
    tabs: state.tabs,
    savedAt,
    backlinks,
    openNote,
    closeTab,
    newNote,
    createNote,
    renameNote,
    duplicateNote,
    deleteNote,
    updateContent,
    clearAll,
    importFiles,
  }
}

export type Vault = ReturnType<typeof useVault>
