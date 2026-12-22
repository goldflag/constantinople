// "About this reconstruction": what is certain, what is invented, and whose work it uses.
const link = (text, href) => {
  const a = document.createElement('a')
  a.textContent = text
  a.href = href
  a.target = '_blank'
  a.rel = 'noopener'
  return a
}
const make = (tag, ...children) => {
  const e = document.createElement(tag)
  e.append(...children)
  return e
}
/** Bold, code and addresses of one line of Markdown, as nodes: nothing from the file is read as HTML. */
function line(text) {
  const out = []
  for (const part of text.split(/(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s,)]+)/)) {
    if (!part) continue
    if (part.startsWith('**')) out.push(make('b', part.slice(2, -2)))
    else if (part.startsWith('`')) out.push(part.slice(1, -1))
    else if (/^https?:/.test(part)) {
      const [, url, end] = /^(.*?)([.;:]?)$/.exec(part)
      out.push(link(url.replace(/^https?:\/\/(www\.)?/, ''), url), end)
    } else out.push(part)
  }
  return out
}
/** The little Markdown that data/credits.md uses: headings, paragraphs, lists and tables. Tables become lists. */
export function credits(text) {
  const out = []
  let list = null, head = null, last = null
  for (const l of text.split('\n')) {
    if (/^# /.test(l)) continue
    if (/^#+ /.test(l)) (list = head = last = null), out.push(make('h4', ...line(l.replace(/^#+ /, '').replace(/ \(`.*/, ''))))
    else if (/^\|/.test(l)) {
      const cells = l.split('|').slice(1, -1).map((c) => c.trim())
      if (!head) head = cells
      else if (!/^:?-+/.test(cells[0])) {
        if (!list) out.push((list = make('ul')))
        const url = cells.findIndex((c) => /^https?:/.test(c)), first = url >= 0 && !/\s/.test(cells[url]) ? link(cells[0], cells[url]) : make('b', cells[0])
        const rest = cells.map((c, i) => (i && c && !(i === url && first.href) ? (head[i] === 'Used in layers' || head[i] === 'Used for' ? 'used for ' : '') + c : null)).filter(Boolean)
        list.append(make('li', first, ...rest.flatMap((c) => [', ', ...line(c)])))
      }
    } else if (/^- /.test(l)) {
      if (!list || head) out.push((list = make('ul'))), (head = null)
      list.append((last = make('li', ...line(l.slice(2)))))
    } else if (!l.trim()) (last = null), head && (head = list = null)
    else if (last) last.append(' ', ...line(l.trim()))
    else (list = null), out.push((last = make('p', ...line(l))))
  }
  return out
}
/** Fills the list of credits when it is opened for the first time. The file is bundled with the built app. */
export function wireAbout(box) {
  box.addEventListener('toggle', async () => {
    const into = box.querySelector('div')
    if (!box.open || into.childElementCount) return
    try {
      const { default: text } = await import('../../data/credits.md?raw')
      into.replaceChildren(...credits(text))
    } catch {
      into.replaceChildren(make('p', 'The list could not be loaded. It is in the file data/credits.md.'))
    }
  })
}
