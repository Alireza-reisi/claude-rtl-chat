import { expect, test } from 'claude-code/testing'

import { linkFiles, resolveColors, splitBlocks, toFileUrl, toUnified } from './format.ts'

test('Persian lines go RTL; code, tables and English stay markdown', () => {
  const blocks = splitBlocks([
    '## عنوان',
    'این تابع (`get_items`) لیست را برمی‌گرداند',
    'و ادامهٔ همان پاراگراف.',
    '',
    '- مورد اول',
    '2. مورد دوم',
    '```py',
    '# کامنت فارسی داخل کد',
    'x = 1',
    '```',
    'Plain English line.',
  ].join('\n'))

  expect(blocks.map(b => (b.kind === 'rtl' ? b.style : 'md'))).toEqual(['h', 'p', 'li', 'li', 'md'])
  expect(blocks[1]).toMatchObject({ text: 'این تابع (`get_items`) لیست را برمی‌گرداند\nو ادامهٔ همان پاراگراف.' })
  expect(blocks[3]).toMatchObject({ marker: '2.' })
  expect(blocks[4]).toMatchObject({ text: expect.stringContaining('# کامنت فارسی داخل کد') })
})

test('unified diff keeps counts and recounts a cut hunk', () => {
  const h = [{ oldStart: 41, newStart: 41, lines: [' a', '-b', '+c', '+d', ' e', '\\ No newline at end of file'] }]
  expect(toUnified(h)).toEqual({ source: '@@ -41,3 +41,4 @@\n a\n-b\n+c\n+d\n e', added: 2, removed: 1, hidden: 0 })
  expect(toUnified(h, 3)).toEqual({ source: '@@ -41,2 +41,2 @@\n a\n-b\n+c', added: 2, removed: 1, hidden: 2 })
})

test('colors: palette, hex overrides, and bad values fall back', () => {
  expect(resolveColors({}).card).toBe('#0f1522')
  expect(resolveColors({ palette: 'teal' }).card).toBe('#16272a')
  expect(resolveColors({ palette: 'nope' }).card).toBe('#0f1522')
  const c = resolveColors({ palette: 'graphite', cardColor: ' #123456 ', accentColor: 'red', textColor: '#abc' })
  expect([c.card, c.accent, c.text, c.border]).toEqual(['#123456', '#e0a458', '#abc', '#3a332c'])
})

test('file links become file:/// URLs; web links and code fences stay', () => {
  const cwd = 'G:\\work\\app\\'
  expect(toFileUrl('src/a b.ts#L42', cwd)).toBe('file:///G:/work/app/src/a%20b.ts#L42')
  expect(toFileUrl('./src/a.ts', cwd)).toBe('file:///G:/work/app/src/a.ts')
  expect(toFileUrl('C:/Users/x/a.py', cwd)).toBe('file:///C:/Users/x/a.py')
  expect(toFileUrl('/home/x/a.py', '/srv')).toBe('file:///home/x/a.py')
  expect(toFileUrl('https://example.com/a', cwd)).toBe('https://example.com/a')
  expect(toFileUrl('#top', cwd)).toBe('#top')
  const md = 'see [a](src/a.ts)\n```\n[b](src/b.ts)\n```\n[c](https://x.io)'
  expect(linkFiles(md, '/w')).toBe('see [a](file:///w/src/a.ts)\n```\n[b](src/b.ts)\n```\n[c](https://x.io)')
})

const MSG = { plugin: 'rtl-chat', component: 'AssistantMessage' } as const

test('lines stay separate and file links point at the session directory', async ($, on) => {
  on('session.cwd', () => '/w')
  const text = 'سطر اول\nسطر دوم با [فایل](src/a.ts)\n\nSee [b](src/b.ts)'
  const ui = await $.ui.mount({ ...MSG, surface: 'vscode', props: { text, isFirstOfReply: true } })
  const first = await ui.find({ type: 'Text', text: /سطر اول/ })
  expect(first?.text).not.toMatch(/سطر دوم/)
  expect(await ui.find({ type: 'Markdown', props: { text: '↳ [فایل](file:///w/src/a.ts)' } })).toBeDefined()
  expect(await ui.find({ type: 'Markdown', props: { text: 'See [b](file:///w/src/b.ts)' } })).toBeDefined()
  await ui.unmount()
})

test('a user card color reaches the drawing', { options: { cardColor: '#222222' } }, async $ => {
  const ui = await $.ui.mount({ ...MSG, surface: 'vscode', props: { text: 'سلام', isFirstOfReply: true } })
  expect(await ui.find({ type: 'Box', props: { backgroundColor: '#222222' } })).toBeDefined()
  await ui.unmount()
})

test('a Persian reply draws an RTL-isolated Text on vscode, untouched on terminal', async ($, on) => {
  on('ui.render', ($, e) => $.ui.resolve(e).Text({ children: ['engine'] }))
  const props = { text: 'سلام **دنیا** (`x`)\n\n```py\nx = 1\n```', isFirstOfReply: true }
  const ui = await $.ui.mount({ ...MSG, surface: 'vscode', props })
  expect(await ui.find({ type: 'Text', text: /\u2067.*سلام/s })).toBeDefined()
  expect(await ui.find({ type: 'Markdown' })).toBeDefined()
  await ui.unmount()

  const term = await $.ui.mount({ ...MSG, surface: 'terminal', props })
  expect(await term.find({ type: 'Text', text: 'engine' })).toBeDefined()
  await term.unmount()
})

test('an Edit row draws its diff on vscode', async $ => {
  const ui = await $.ui.mount({
    plugin: 'rtl-chat', surface: 'vscode', component: 'ToolUse',
    props: {
      tool_use_id: 't1', tool: 'Edit', input: {}, isRunning: false, isErrored: false, isInterrupted: false,
      output: { filePath: 'src/app.py', structuredPatch: [{ oldStart: 1, oldLines: 1, newStart: 1, newLines: 1, lines: ['-a', '+b'] }] },
    },
  })
  expect(await ui.find({ type: 'Text', text: /app\.py/ })).toBeDefined()
  expect(await ui.find({ type: 'Code' })).toBeDefined()
  await ui.unmount()
})
