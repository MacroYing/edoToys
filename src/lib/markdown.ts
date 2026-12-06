import { marked } from 'marked'
import type { RendererThis } from 'marked'
import DOMPurify from 'dompurify'
import { escapeHtml, slugify } from './utils'

type InlineToken = {
  type: string
  raw?: string
  text?: string
  tokens?: InlineToken[]
  items?: InlineToken[]
}

function tokenText(tokens: InlineToken[] | undefined): string {
  if (!tokens) return ''
  return tokens
    .map((token) => {
      if (token.type === 'text' || token.type === 'codespan' || token.type === 'escape') {
        return token.text ?? token.raw ?? ''
      }
      if (token.type === 'br') return ' '
      return tokenText(token.tokens)
    })
    .join('')
}

function uniqueSlug(base: string, used: Map<string, number>): string {
  const count = used.get(base) ?? 0
  used.set(base, count + 1)
  return count === 0 ? base : `${base}-${count + 1}`
}

const wikiLink = {
  name: 'wikilink',
  level: 'inline' as const,
  start(src: string) {
    const index = src.indexOf('[[')
    return index < 0 ? undefined : index
  },
  tokenizer(src: string) {
    const match = /^\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/.exec(src)
    if (!match) return undefined
    return {
      type: 'wikilink',
      raw: match[0],
      target: match[1].trim(),
      label: (match[2] ?? match[1]).trim(),
    }
  },
  renderer(token: { target: string; label: string }) {
    return `<a class="note-link" href="#" data-note-target="${escapeHtml(token.target)}">${escapeHtml(token.label)}</a>`
  },
}

marked.setOptions({ gfm: true, breaks: false })
marked.use({ extensions: [wikiLink] })

export function renderMarkdown(source: string, copyLabel = 'Copy'): string {
  const used = new Map<string, number>()
  const renderer = new marked.Renderer()

  renderer.heading = function heading(this: RendererThis, token) {
    const depth = token.depth
    const inner = this.parser.parseInline(token.tokens) as string
    const plain = tokenText(token.tokens as InlineToken[])
    const id = uniqueSlug(slugify(plain), used)
    return `<h${depth} id="${id}">${inner}</h${depth}>\n`
  }

  renderer.link = function link(this: RendererThis, token) {
    const inner = this.parser.parseInline(token.tokens) as string
    const title = token.title ? ` title="${escapeHtml(token.title)}"` : ''
    const href = String(token.href ?? '')
    if (/^https?:\/\//i.test(href)) {
      return `<a href="${escapeHtml(href)}"${title} target="_blank" rel="noreferrer noopener">${inner}</a>`
    }
    if (/^(javascript|data|vbscript):/i.test(href)) return inner
    return `<a href="${escapeHtml(href)}"${title}>${inner}</a>`
  }

  renderer.code = function code(this: RendererThis, token) {
    const language = String(token.lang ?? '').trim().split(/\s+/)[0] ?? ''
    const langClass = language ? ` language-${escapeHtml(language)}` : ''
    return `<pre class="code-block"><code class="code${langClass}">${escapeHtml(token.text)}</code><button type="button" class="code-copy" data-copy aria-label="${escapeHtml(copyLabel)}">${escapeHtml(copyLabel)}</button></pre>\n`
  }

  const html = marked.parse(source, { renderer, async: false }) as string

  return DOMPurify.sanitize(html, {
    ADD_ATTR: ['data-copy', 'data-note-target', 'id'],
    ADD_TAGS: ['button'],
  })
}

export type Heading = {
  level: number
  text: string
  line: number
  id: string
}

function cleanHeadingText(raw: string): string {
  return raw
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_match, target: string, label?: string) => label ?? target)
    .replace(/[`*_~]/g, '')
    .replace(/<[^>]+>/g, '')
    .trim()
}

export function extractHeadings(source: string): Heading[] {
  const headings: Heading[] = []
  const used = new Map<string, number>()
  const lines = source.split('\n')
  let fence: string | null = null

  lines.forEach((line, index) => {
    const fenceMatch = /^(`{3,}|~{3,})/.exec(line)
    if (fenceMatch) {
      const marker = fenceMatch[1][0]
      if (!fence) fence = marker
      else if (fence === marker) fence = null
      return
    }
    if (fence) return
    const match = /^(#{1,6})\s+(.*)$/.exec(line)
    if (!match) return
    const text = cleanHeadingText(match[2].replace(/\s*#+\s*$/, ''))
    if (!text) return
    const id = uniqueSlug(slugify(text), used)
    headings.push({ level: match[1].length, text, line: index + 1, id })
  })

  return headings
}
