import { useMemo } from 'react'
import { renderMarkdown } from '@/lib/markdown'
import { toast } from '@/components/liquid-glass/glass-toast'

type Props = {
  content: string
  onOpenWiki: (title: string) => void
}

export default function ReadingView({ content, onOpenWiki }: Props) {
  const html = useMemo(() => renderMarkdown(content), [content])

  async function handleClick(event: React.MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement

    const copyButton = target.closest('[data-copy]')
    if (copyButton && copyButton.closest('pre')) {
      const code = copyButton.closest('pre')?.querySelector('code')
      const text = code?.textContent ?? ''
      try {
        await navigator.clipboard.writeText(text)
        toast.success('Code copied')
      } catch {
        toast.error('Could not copy the code')
      }
      return
    }

    const wiki = target.closest('[data-note-target]')
    if (wiki) {
      event.preventDefault()
      const title = wiki.getAttribute('data-note-target')
      if (title) onOpenWiki(title)
    }
  }

  return (
    <div className="h-full overflow-y-auto" onClick={handleClick}>
      <article
        className="prose-glass mx-auto max-w-[68ch] px-6 py-8 sm:px-10 sm:py-10"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  )
}
