// Pure helpers: colors from the user's options, RTL / markdown blocks, inline spans, unified diffs.

const PALETTES = {
  midnight: { card: '#0f1522', border: '#1c2638', accent: '#4f8fef', text: '#d4dbe7', code: '#f5c062', codeBg: '#18223a', header: '#121a2b', added: '#3fd68f', removed: '#ff6b81' },
  graphite: { card: '#26221e', border: '#3a332c', accent: '#e0a458', text: '#ece4d8', code: '#f2c078', codeBg: '#332d27', header: '#2e2924', added: '#9ccc65', removed: '#ef8a73' },
  teal: { card: '#16272a', border: '#234044', accent: '#2ec4b6', text: '#dbecea', code: '#ffd580', codeBg: '#1d3538', header: '#1a3134', added: '#4fd1a5', removed: '#ff7a8a' },
}

export type Colors = (typeof PALETTES)['midnight']

const OVERRIDES = {
  cardColor: 'card', borderColor: 'border', accentColor: 'accent',
  textColor: 'text', codeColor: 'code', codeBackground: 'codeBg',
} as const

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

// Values come from the user's settings: an unknown palette or a non-hex color falls back to the palette.
export function resolveColors(options: Readonly<Record<string, unknown>>): Colors {
  const name = options.palette as keyof typeof PALETTES
  const colors = { ...(PALETTES[name] ?? PALETTES.midnight) }
  for (const [option, key] of Object.entries(OVERRIDES)) {
    const value = String(options[option] ?? '').trim()
    if (HEX.test(value)) colors[key] = value
  }
  return colors
}

const PERSIAN = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/

export const hasPersian = (s: string) => PERSIAN.test(s)

export type Block =
  | { kind: 'rtl'; style: 'p' | 'h' | 'li'; marker: string; indent: number; text: string }
  | { kind: 'md'; text: string }

export function splitBlocks(md: string): Block[] {
  const out: Block[] = []
  let buf: string[] = []
  let inFence = false
  let lastWasP = false
  const flush = () => {
    const text = buf.join('\n').trim()
    if (text) out.push({ kind: 'md', text })
    buf = []
  }

  for (const line of md.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence
      buf.push(line)
      lastWasP = false
      continue
    }
    // Code, tables, quotes and lines with no Persian keep the normal markdown renderer.
    if (inFence || /^\s*[|>]/.test(line) || !hasPersian(line)) {
      if (line.trim() || buf.length) buf.push(line)
      lastWasP = false
      continue
    }
    flush()
    const h = line.match(/^#{1,6}\s+(.*)$/)
    const li = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/)
    if (h) {
      out.push({ kind: 'rtl', style: 'h', marker: '', indent: 0, text: h[1] })
      lastWasP = false
    } else if (li) {
      const marker = /\d/.test(li[2]) ? li[2] : '•'
      out.push({ kind: 'rtl', style: 'li', marker, indent: Math.floor(li[1].length / 2), text: li[3] })
      lastWasP = false
    } else {
      const prev = out[out.length - 1]
      // Keep the author's line breaks: each line is drawn as its own RTL row.
      if (lastWasP && prev?.kind === 'rtl') prev.text += '\n' + line.trim()
      else out.push({ kind: 'rtl', style: 'p', marker: '', indent: 0, text: line.trim() })
      lastWasP = true
    }
  }
  flush()
  return out
}

// A plugin's Markdown only makes https:, http: and file: links clickable, so file paths become file:/// URLs.
export function toFileUrl(href: string, cwd: string): string {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(href) || /^(mailto|tel):/i.test(href) || href.startsWith('#')) return href
  const hash = href.indexOf('#')
  const path = hash < 0 ? href : href.slice(0, hash)
  const fragment = hash < 0 ? '' : href.slice(hash)
  const isAbsolute = /^[A-Za-z]:[\\/]/.test(path) || /^[\\/]/.test(path)
  if (!isAbsolute && !cwd) return href
  const full = (isAbsolute ? path : `${cwd.replace(/[\\/]+$/, '')}/${path.replace(/^\.[\\/]/, '')}`).replace(/\\/g, '/')
  return encodeURI('file:///' + full.replace(/^\/+/, '')) + fragment
}

// shortcut: a `[x](y)` written inside inline code is rewritten too; fenced blocks are skipped.
export function linkFiles(md: string, cwd: string): string {
  let inFence = false
  return md
    .split('\n')
    .map(line => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence
      return inFence ? line : line.replace(/\]\(([^)\s]+)\)/g, (_, href: string) => `](${toFileUrl(href, cwd)})`)
    })
    .join('\n')
}

export type Span = { t: 'text' | 'bold' | 'code'; s: string } | { t: 'link'; s: string; href: string }

export function parseInline(text: string): Span[] {
  const out: Span[] = []
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g
  let at = 0
  for (const m of text.matchAll(re)) {
    if (m.index! > at) out.push({ t: 'text', s: text.slice(at, m.index) })
    if (m[1] !== undefined) out.push({ t: 'bold', s: m[1] })
    else if (m[2] !== undefined) out.push({ t: 'code', s: m[2] })
    else out.push({ t: 'link', s: m[3], href: m[4] })
    at = m.index! + m[0].length
  }
  if (at < text.length) out.push({ t: 'text', s: text.slice(at) })
  return out
}

export type Hunk = { oldStart: number; newStart: number; lines: string[] }

// Unified-diff text for <Code format="diff">, cut at `max` lines; headers are recounted so a cut hunk still parses.
export function toUnified(hunks: readonly Hunk[], max = 400): { source: string; added: number; removed: number; hidden: number } {
  const parts: string[] = []
  let added = 0
  let removed = 0
  let shown = 0
  let hidden = 0
  for (const h of hunks) {
    const all = h.lines.filter(l => !l.startsWith('\\'))
    for (const l of all) {
      if (l[0] === '+') added++
      if (l[0] === '-') removed++
    }
    const lines = all.slice(0, Math.max(0, max - shown))
    hidden += all.length - lines.length
    if (!lines.length) continue
    shown += lines.length
    const oldN = lines.filter(l => l[0] !== '+').length
    const newN = lines.filter(l => l[0] !== '-').length
    parts.push(`@@ -${h.oldStart},${oldN} +${h.newStart},${newN} @@`, ...lines)
  }
  return { source: parts.join('\n'), added, removed, hidden }
}
