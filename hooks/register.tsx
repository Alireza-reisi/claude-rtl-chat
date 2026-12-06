import type { Register } from 'claude-code'

import { linkFiles, parseInline, resolveColors, splitBlocks, toFileUrl, toUnified, type Hunk, type Span } from './format.ts'

// VS Code's Text takes no `dir`, so Unicode isolates set the reading order instead.
const RLI = '\u2067'
const LRI = '\u2066'
const PDI = '\u2069'

const isPainted = (surface: string) => surface === 'vscode' || surface === 'desktop'

type FileResult = { filePath: string; structuredPatch: Hunk[]; type?: string; content?: string }

export const register: Register = (on, options) => {
  const C = resolveColors(options)

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    if (!isPainted(e.surface) || !e.props.text.trim()) return next(e)
    const { Box, Text, Markdown } = $.ui.resolve(e)
    // Without a directory, relative links are left as written rather than losing the whole card.
    const cwd = await $.session.cwd().catch(() => '')

    const inline = (spans: Span[]) =>
      spans.map(s =>
        s.t === 'bold' ? <Text bold color={C.text}>{s.s}</Text>
        : s.t === 'code' ? <Text color={C.code} backgroundColor={C.codeBg}>{` ${LRI}${s.s}${PDI} `}</Text>
        : s.t === 'link' ? <Text color={C.accent} underline>{s.s}</Text>
        : s.s,
      )

    return (
      <Box flexDirection="column" backgroundColor={C.card} borderStyle="round" borderColor={C.border} paddingX={2} paddingY={1}>
        {splitBlocks(e.props.text).map(b => {
          if (b.kind === 'md') return <Box marginBottom={1}><Markdown text={linkFiles(b.text, cwd)} /></Box>
          const lines = b.text.split('\n').map(parseInline)
          // A Text can't hold a working file link on vscode, so links are repeated below as markdown.
          const links = lines.flat().filter(s => s.t === 'link')
          return (
            <Box flexDirection="column" alignItems="flex-end" marginBottom={1} paddingRight={b.indent * 2}>
              {lines.map((spans, i) => (
                <Text color={b.style === 'h' ? C.accent : C.text} bold={b.style === 'h'}>
                  {RLI}
                  {i === 0 && b.marker ? <Text color={C.accent}>{`${b.marker} `}</Text> : ''}
                  {inline(spans)}
                  {PDI}
                </Text>
              ))}
              {links.length > 0 && (
                <Markdown dimColor text={'↳ ' + links.map(l => `[${l.s}](${l.t === 'link' ? toFileUrl(l.href, cwd) : ''})`).join(' · ')} />
              )}
            </Box>
          )
        })}
      </Box>
    )
  })

  on('ui.render', { component: 'ToolUse' }, ($, e, next) => {
    const p = e.props
    const out = p.output as FileResult | undefined
    if (
      !isPainted(e.surface) || (p.tool !== 'Edit' && p.tool !== 'Write') ||
      p.isRunning || p.isErrored || p.isInterrupted || !Array.isArray(out?.structuredPatch)
    ) return next(e)

    // A new file has no patch: show its content as all additions.
    const hunks: Hunk[] = out.structuredPatch.length || out.type !== 'create' || out.content === undefined
      ? out.structuredPatch
      : [{ oldStart: 0, newStart: 1, lines: out.content.split('\n').map(l => '+' + l) }]
    const { source, added, removed, hidden } = toUnified(hunks)
    const { Box, Text, Code } = $.ui.resolve(e)

    return (
      <Box flexDirection="column" borderStyle="round" borderColor={C.border}>
        <Box flexDirection="row" justifyContent="space-between" backgroundColor={C.header} paddingX={1}>
          <Text color={C.accent}>{`✎ ${out.filePath}`}</Text>
          <Text>
            <Text color={C.added}>{`+${added} `}</Text>
            <Text color={C.removed}>{`−${removed}`}</Text>
          </Text>
        </Box>
        {source ? <Code format="diff" source={source} path={out.filePath} /> : null}
        {hidden > 0 && <Box paddingX={1}><Text dimColor>{`… ${hidden} more lines`}</Text></Box>}
      </Box>
    )
  })
}
