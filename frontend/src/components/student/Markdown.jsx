/**
 * Rendu minimal et sûr (aucun HTML injecté) des réponses de l'assistant :
 * paragraphes, listes « - » / « 1. », **gras**, *italique*, `code` et blocs ```.
 */
export default function Markdown({ text }) {
  const blocks = []
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (line.trim().startsWith('```')) {
      const code = []
      i += 1
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++])
      i += 1
      blocks.push({ type: 'code', text: code.join('\n') })
    } else if (/^\s*[-*•]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*•]\s+/, ''))
      blocks.push({ type: 'ul', items })
    } else if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))
      blocks.push({ type: 'ol', items })
    } else if (!line.trim()) {
      i += 1
    } else {
      const para = []
      while (i < lines.length && lines[i].trim() && !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]) && !lines[i].trim().startsWith('```')) {
        para.push(lines[i++].replace(/^#+\s*/, ''))
      }
      blocks.push({ type: 'p', text: para.join(' ') })
    }
  }

  return (
    <div className="space-y-2.5">
      {blocks.map((b, k) => {
        if (b.type === 'code') {
          return (
            <pre key={k} className="overflow-x-auto rounded-lg bg-ink px-3.5 py-3 font-mono text-[12.5px] leading-relaxed text-white/90">
              {b.text}
            </pre>
          )
        }
        if (b.type === 'ul' || b.type === 'ol') {
          const List = b.type
          return (
            <List key={k} className={`space-y-1 pl-5 ${b.type === 'ul' ? 'list-disc' : 'list-decimal'} marker:text-subtle`}>
              {b.items.map((item, n) => (
                <li key={n}>
                  <Inline text={item} />
                </li>
              ))}
            </List>
          )
        }
        return (
          <p key={k}>
            <Inline text={b.text} />
          </p>
        )
      })}
    </div>
  )
}

function Inline({ text }) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g).filter(Boolean)
  return parts.map((part, k) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={k} className="font-semibold text-ink">{part.slice(2, -2)}</strong>
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={k} className="rounded bg-canvas px-1 py-0.5 font-mono text-[0.9em] text-ink ring-1 ring-line">
          {part.slice(1, -1)}
        </code>
      )
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={k}>{part.slice(1, -1)}</em>
    return part
  })
}
