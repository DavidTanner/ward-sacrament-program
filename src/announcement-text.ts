// Turns an announcement's text into page content. The format is in docs/announcements.md.

// A ")" belongs to an address only if the address has its "(".
const ADDRESS = String.raw`https://(?:[^\s()<>"]|\([^\s()<>"]*\))+`

// **bold**, [label](address), or a bare address without the punctuation that ends the sentence.
const MARK = new RegExp(String.raw`\*\*(?!\s*\*)(.+?)\*\*|\[([^[\]]+)\]\((${ADDRESS})\)|(${ADDRESS}(?<![.,;:!?…'’”*\]]))`, 'gisu')

/** One `<p>` for each paragraph. Anything that isn't valid formatting stays as plain text. */
export function announcementText(text: string): DocumentFragment {
  const content = document.createDocumentFragment()
  for (const paragraph of text.trim().split(/\n\s*\n/)) {
    if (paragraph) addMarked(content.appendChild(document.createElement('p')), paragraph)
  }
  return content
}

function addMarked(parent: HTMLElement, text: string, insideLink = false) {
  let end = 0
  for (const match of text.matchAll(MARK)) {
    const [all, bold, label, address, bare] = match
    addLines(parent, text.slice(end, match.index))
    end = match.index + all.length
    const href = insideLink ? undefined : safeHref(address ?? bare, label)
    if (bold) {
      addMarked(parent.appendChild(document.createElement('strong')), bold, insideLink)
    }
    else if (href) {
      const link = parent.appendChild(document.createElement('a'))
      link.href = href
      addMarked(link, label ?? all, true)
    }
    else {
      addLines(parent, all)
    }
  }
  addLines(parent, text.slice(end))
}

function addLines(parent: HTMLElement, text: string) {
  for (const [index, line] of text.split('\n').entries()) {
    if (index > 0) parent.append(document.createElement('br'))
    if (line) parent.append(line)
  }
}

/** Undefined if the address isn't valid, or could pass for a different one. */
function safeHref(address = '', label = address): string | undefined {
  const url = parseUrl(address)
  // Invisible characters, such as right-to-left override, and "https://known-site@other-site".
  if (!url || /\p{C}/u.test(address) || url.username || url.password) return undefined
  // A label that shows an address must show the site it opens, even with bold marks or invisible characters in it.
  const shown = label.replace(/[*\p{Cf}]/gu, '')
  if (!shown.trim() || shown.match(/https?:\/\/\S+/gi)?.some(other => parseUrl(other)?.host !== url.host)) return undefined
  return url.href
}

// Not URL.parse: Safari 17 doesn't have it.
export function parseUrl(address: string): URL | undefined {
  try {
    return new URL(address)
  }
  catch {
    return undefined
  }
}
