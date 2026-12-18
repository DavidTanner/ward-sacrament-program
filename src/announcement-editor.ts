// The editor's panel for one announcement, and for the ward's list of sections. The rules are in docs/announcements.md.
import { thisWeekOnly } from './announcements'
import { formatDate } from './dates'
import type { Announcement } from './entries'
import { button, element, sundaySelect } from './page-elements'
import type { Section } from './schema'

/** Such as "Shows January 17, 2027 to January 23, 2027". */
export function showsWhen({ from, until }: Announcement, language: string): string {
  const first = formatDate(from, language)
  return until ? `Shows ${first} to ${formatDate(until, language)}` : `Shows from ${first} until removed`
}

/** The boxes for one announcement. Without `change`, as in the demo, nothing can be changed. `first` is the coming Sunday. */
export function announcementFields(announcement: Announcement, sections: Section[], language: string, first: string, change?: (entry: Announcement) => void): HTMLElement[] {
  let entry = announcement
  const text = document.createElement('textarea')
  text.rows = 5
  text.value = entry.text
  text.readOnly = !change

  const section = document.createElement('select')
  section.add(new Option('No section, shown first', ''))
  for (const [index, { id, heading }] of sections.entries()) section.add(new Option(heading?.trim() || `Section ${String(index + 1)}, no heading`, id))
  section.value = sections.some(({ id }) => id === entry.section) ? entry.section : ''

  const from = sundaySelect([entry.from], first, language, 53)
  from.removeAttribute('aria-label') // its label says more
  from.value = entry.from
  const last = document.createElement('input')
  last.type = 'date'
  last.value = entry.until ?? ''
  last.readOnly = !change
  section.disabled = !change
  from.disabled = !change
  const shows = element('output', '', showsWhen(entry, language))

  function update(until = last.value || undefined): void {
    // A "this week only" announcement moved to another Sunday stays "this week only".
    if (until && until === thisWeekOnly(entry.from)) until = thisWeekOnly(from.value)
    last.value = until ?? ''
    entry = { ...entry, text: text.value, section: section.value, from: from.value, until }
    if (!until) delete entry.until
    shows.textContent = showsWhen(entry, language)
    change?.(entry)
  }
  text.addEventListener('input', () => {
    update()
  })
  for (const box of [section, from, last]) {
    box.addEventListener('change', () => {
      update()
    })
  }

  return [
    labelled('Text', text),
    labelled('Section', section),
    labelled('First Sunday', from),
    labelled('Last day', last),
    ...change
      ? [
          button('This week only', () => {
            update(thisWeekOnly(from.value))
          }),
          button('Until removed', () => {
            last.value = ''
            update()
          }),
        ]
      : [],
    shows,
  ]
}

/** The ward's sections, in order. A new section gets an id that was never used, so it can't take a removed one's announcements. */
export function sectionFields(start: Section[], change?: (sections: Section[]) => void): HTMLElement {
  let sections = start
  const list = element('div')
  draw()
  return list

  function set(next: Section[], index: number, focus?: string): void {
    sections = next
    change?.(next)
    draw()
    const group = list.children[index]
    const pressed = [...group?.querySelectorAll('button') ?? []].find(({ textContent }) => textContent === focus)
    ;(pressed ?? group?.querySelector('input') ?? list.querySelector('button'))?.focus()
  }

  function draw(): void {
    list.replaceChildren(...sections.map((section, index) => {
      const name = `Section ${String(index + 1)}`
      const group = element('div')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', name)
      const heading = document.createElement('input')
      heading.value = section.heading ?? ''
      heading.readOnly = !change
      heading.addEventListener('input', () => {
        sections = sections.map((each, at) => at === index ? { ...each, heading: heading.value } : each)
        change?.(sections)
      })
      group.append(labelled(`${name} heading, optional`, heading))
      if (change) {
        const move = (text: string, to: number) => button(text, () => {
          const next = sections.filter((_, at) => at !== index)
          next.splice(to, 0, sections[index] ?? section)
          set(next, to, text)
        })
        group.append(
          ...index > 0 ? [move('Move up', index - 1)] : [],
          ...index < sections.length - 1 ? [move('Move down', index + 1)] : [],
          button('Remove', () => {
            set(sections.filter((_, at) => at !== index), Math.max(0, index - 1))
          }),
        )
      }
      return group
    }), ...change
      ? [button('Add section', () => {
          set([...sections, { id: crypto.randomUUID(), heading: '' }], sections.length)
        })]
      : [])
  }
}

function labelled(name: string, box: HTMLElement): HTMLElement {
  const label = element('label', '', name)
  label.append(box)
  return label
}
