// Turns published data into the program page. Templates and their rules are in docs/templates.md.
import Mustache from 'mustache'
import * as v from 'valibot'
import { announcementText } from './announcement-text'
import { stillToCome } from './announcements'
import { addDays, formatDate, formatDates } from './dates'
import { directoryLink } from './directory-link'
import { chooseLabels, loadLanguage, type LabelKey } from './labels'
import './program.css'
import { ChurchPage, ImageUrl, OfficerRole, type Item, type PublicDocument, type Theme } from './schema'

type Week = PublicDocument['weeks'][number]
type Labels = Record<LabelKey, string>

const templates = import.meta.glob<string>('./templates/*.html', { query: '?raw', import: 'default' })

/** The segments of each preset, in page order. */
const presets: Record<Theme['preset'], string[]> = { classic: ['cover', 'program', 'footer'] }

/** Settings that add a class, such as `rows-dots`. Each one's look is in program.css. */
const themeClasses = ['fonts', 'divider', 'rows', 'coverShape', 'announcements'] as const

/**
 * With `prompts`, for the editor, an empty field of the week shows text such as "Add Closing Prayer" instead of being hidden.
 * `thisWeek` is what is left of the Sunday before, shown above the program during the week.
 */
export function renderProgram(data: PublicDocument, week: Week, prompts = false, thisWeek: Week['sections'] = []): Promise<HTMLElement> {
  return render(data, week, labels => programView(data, week, labels, prompts, thisWeek))
}

/** "This Week", for the days after a published Sunday: its announcements that haven't passed. `today` is the date where the ward is. */
export function renderThisWeek(data: PublicDocument, week: Week, today: string): Promise<HTMLElement> {
  const sections = stillToCome(week.sections, today)
  const monday = addDays(week.date, 1)
  return render(data, week, labels => ({
    ...programView(data, { ...week, sections }, labels, false),
    subtitle: labels.thisWeek,
    date: monday,
    longDate: formatDates(monday, addDays(week.date, 6), data.ward.language),
    noMeeting: false,
    lists: [],
    later: labels.programLater,
  }))
}

async function render(data: PublicDocument, week: Week, toView: (labels: Labels) => ReturnType<typeof programView>): Promise<HTMLElement> {
  const [language, ...segments] = await Promise.all([
    loadLanguage(data.ward.language),
    ...presets[week.theme.preset].map(name => templates[`./templates/${name}.html`]?.()),
  ])
  const view = toView(chooseLabels(data.labels, language))
  const template = document.createElement('template')
  template.innerHTML = Mustache.render(segments.join(''), view)

  const page = document.createElement('div')
  page.classList.add('program', ...themeClasses.map(setting => `${setting}-${week.theme[setting]}`))
  page.lang = data.ward.language
  page.style.setProperty('--accent', week.theme.accent)
  page.style.setProperty('--accent-text', darkenForText(week.theme.accent))
  page.style.setProperty('--cover-y', `${String(week.theme.coverY ?? 50)}%`)
  page.append(template.content)
  // Moved, not only drawn lower, so screen readers meet the caption in the same order.
  if (week.theme.coverOrder === 'titleFirst') {
    page.querySelector('.cover')?.classList.add('cover-titleFirst')
    page.querySelector('.cover .date')?.after(...page.querySelectorAll('.cover figure'))
  }

  // Addresses never go through a template: escaping doesn't make an address safe.
  // They're checked again here because editors write the Public file.
  const source = (data?: string) => data !== undefined && v.is(ImageUrl, data) ? data : ''
  page.querySelector('.cover img')?.setAttribute('src', source(view.cover?.data))
  const extraPage = page.querySelector('.extra-page img')
  extraPage?.setAttribute('src', source(view.extraPage?.data))
  extraPage?.setAttribute('alt', data.display.extraPageText?.trim() ?? '')
  for (const [index, link] of page.querySelectorAll<HTMLAnchorElement>('.contacts a').entries()) {
    const contact = view.contacts?.list[index]
    if (contact) link.href = directoryLink(contact)
  }
  for (const [index, link] of page.querySelectorAll<HTMLAnchorElement>('.credit a').entries()) {
    const address = view.credits[index]?.page
    if (address !== undefined && v.is(ChurchPage, address)) link.href = address
  }
  // In page order: This Week comes before the program's own announcements.
  const texts = [view.thisWeek, view.announcements].flatMap(block => block?.sections.flatMap(section => section.items) ?? [])
  for (const [index, item] of page.querySelectorAll('.announcement').entries()) {
    item.append(announcementText(texts[index]?.text ?? ''))
  }
  return page
}

/** The color, darkened until it has a contrast of 4.5 to 1 on white, so a ward can pick any color. */
function darkenForText(color: string): string {
  let channels = [1, 3, 5].map(start => parseInt(color.slice(start, start + 2), 16))
  while (contrastOnWhite(channels) < 4.5) channels = channels.map(channel => Math.floor(channel * 0.98))
  return `rgb(${channels.join(', ')})`
}

/** The contrast ratio from WCAG 2. */
function contrastOnWhite(channels: number[]): number {
  const [red = 0, green = 0, blue = 0] = channels.map((channel) => {
    const value = channel / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 1.05 / (0.2126 * red + 0.7152 * green + 0.0722 * blue + 0.05)
}

interface Field { entry: string, field: string, text: string, style: string }

// A template reads a name it can't find from the object around it, so each object lists every name, even when empty.
interface Row { heading?: Field, label: string, customLabel?: Field, value: (Field & { before: string })[], below: Field[] }

function programView(data: PublicDocument, week: Week, labels: Labels, prompts: boolean, thisWeek: Week['sections'] = []) {
  const { display, ward } = data
  const noMeeting = week.type === 'noMeeting'

  /** One field, or none if it's empty. `name` is for its prompt. */
  function show(entry: string, field: string, text: string | undefined, name: string): Field[] {
    if (text?.trim()) return [{ entry, field, text, style: '' }]
    return prompts ? [{ entry, field, text: `Add ${name}`, style: 'prompt' }] : []
  }

  /** No row if nothing is filled in. The first line with text is beside the label, and the others are below. */
  function row(label: string, lines: Field[][], customLabel?: Field, separator = ', '): Row[] {
    const [value, ...below] = lines.filter(line => line.length > 0)
    if (!value) return []
    return [{
      heading: undefined,
      label,
      customLabel,
      value: value.map((field, index) => ({ ...field, before: index > 0 ? separator : '' })),
      below: below.flat(),
    }]
  }

  function itemRow(item: Item): Row[] {
    const { id } = item
    switch (item.kind) {
      case 'hymn': {
        // Printed as "#2 The Spirit of God".
        const number = item.number === undefined ? undefined : `#${String(item.number)}`
        const { title } = item
        const { hymns } = display
        // A hymn without the part the ward shows, such as one with no number, shows the other part.
        const hasNumber = hymns !== 'title' || !title.trim()
        const hasTitle = hymns !== 'number' || !number
        return row(labels[`${item.role}Hymn`], [[
          ...hasNumber ? show(id, 'number', number, 'number') : [],
          ...hasTitle ? show(id, 'title', title, 'title') : [],
        ]], undefined, ' ')
      }
      case 'prayer': {
        const label = labels[`${item.role}Prayer`]
        return row(label, [show(id, 'name', item.name?.trim() || (prompts ? '' : display.emptyPrayer), label)])
      }
      case 'speaker': {
        const label = item.youth ? labels.youthSpeaker : labels.speaker
        return row(label, [show(id, 'name', item.name, label), show(id, 'topic', item.topic, 'topic')])
      }
      case 'musicalNumber':
        return row(labels.musicalNumber, [
          show(id, 'performers', item.performers, labels.musicalNumber),
          show(id, 'title', item.title, 'title'),
        ])
      case 'section':
        return [{ heading: { entry: id, field: 'name', text: labels[item.name], style: '' }, label: '', value: [], below: [] }]
      case 'custom':
        return row('', [show(id, 'text', item.text, 'text')], show(id, 'label', item.label, 'label')[0])
    }
  }

  function reason(): Field[] {
    if (week.reason === 'other') return show('week', 'reasonText', week.reasonText, 'reason')
    return show('week', 'reason', week.reason && labels[week.reason], 'reason')
  }

  const officers = OfficerRole.options
    .filter(role => display.officers.includes(role))
    .flatMap(role => row(labels[role], [show(role, 'name', week.officers[role], labels[role])]))
  const announcementSections = (sections: Week['sections']) => sections
    .map(({ heading, announcements }) => ({
      heading: heading?.trim(),
      items: announcements.filter(({ text }) => text.trim()),
    }))
    .filter(({ items }) => items.length > 0)
  const sections = announcementSections(week.sections)
  const above = announcementSections(thisWeek)
  const contacts = data.contacts
    .filter(({ label }) => label.trim())
    .map(contact => ({ ...contact, note: contact.note?.trim() }))
  const missionaries = data.missionaries
    .filter(({ name }) => name.trim())
    .map(({ name, mission, details }) => ({ name, mission: mission.trim(), details: details?.trim() }))

  const cover = data.images.find(({ id }) => id === week.theme.cover)
  const extraPage = data.images.find(({ id }) => id === week.theme.extraPage)

  return {
    labels,
    cover,
    extraPage,
    // A linked picture's credit, once even if it's both pictures.
    credits: [...new Set([cover, extraPage])].flatMap(image => image?.credit ? [image] : []),
    caption: display.coverCaption?.trim(),
    subtitle: display.coverSubtitle?.trim(),
    ward: ward.name,
    date: week.date,
    longDate: formatDate(week.date, ward.language),
    noMeeting: noMeeting && { reason: reason() },
    later: '',
    lists: noMeeting ? [] : [officers, week.items.flatMap(itemRow)].filter(rows => rows.length > 0).map(rows => ({ rows })),
    thisWeek: above.length > 0 ? { sections: above } : undefined,
    announcements: sections.length > 0 ? { sections } : undefined,
    contacts: contacts.length > 0 ? { list: contacts } : undefined,
    missionaries: missionaries.length > 0 ? { list: missionaries } : undefined,
  }
}
