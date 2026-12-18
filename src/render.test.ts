// @vitest-environment jsdom
import { expect, test } from 'vitest'
import licenses from '../public/font-licenses.txt?raw'
import en from './languages/en'
import css from './program.css?raw'
import { renderProgram, renderThisWeek } from './render'
import { sample } from './sample'
import { Theme, type Display, type Item, type PublicDocument } from './schema'

type Week = PublicDocument['weeks'][number]

/** The sample with changes, rendered. */
async function render(change: (data: PublicDocument, week: Week) => void = () => undefined, prompts = false) {
  const data = structuredClone(sample)
  const [week] = data.weeks
  if (!week) throw new Error('The sample has no week')
  change(data, week)
  return renderProgram(data, week, prompts)
}

const textOf = (element: Element | null | undefined) => element?.textContent.replace(/\s+/g, ' ').trim()
const texts = (page: Element, selector: string) => [...page.querySelectorAll(selector)].map(textOf)

/** The rows for one item, as text, such as "Speaker|Sister Joanna Reyes|Finding peace". */
async function renderItem(item: Item, display: Partial<Display> = {}, prompts = false) {
  const page = await render((data, week) => {
    Object.assign(data.display, display, { officers: [] })
    week.items = [item]
  }, prompts)
  return [...page.querySelectorAll('.rows > li')].map(row => texts(row, '.label, .value, .below, h2').join('|'))
}

test('the sample shows everything, in order', async () => {
  const page = await render()
  expect(page.lang).toBe('en')
  expect(page.style.getPropertyValue('--accent')).toBe('#2F5447')
  expect(texts(page, 'h1, .ward, .date, figcaption')).toEqual(['Evening in the hollow', 'Sacrament Meeting', 'Maple Hollow Ward', 'January 17, 2027'])
  expect(page.querySelector('img')?.src).toBe(sample.images[0]?.data)
  expect(texts(page, '.row')).toEqual([
    'Presiding Bishop Daniel Hartwell',
    'Conducting Brother Owen Pruitt',
    'Chorister Sister Lena Marsh',
    'Accompanist Brother Theo Vance',
    'Opening Hymn #2 The Spirit of God',
    'Invocation Sister Clara Whitlock',
    'Sacrament Hymn #193 I Stand All Amazed',
    'Youth Speaker Miles Anders',
    'Speaker Sister Joanna Reyes',
    'Musical Number Ward Choir',
    'Narrator Brother Elias Moreno',
    'Speaker Brother Samuel Okoro',
    'Closing Hymn #152 God Be with You Till We Meet Again',
    'Benediction By Invitation',
  ])
  expect(texts(page, 'h2, h3')).toEqual([
    'Ward Business',
    'Administration of the Sacrament',
    'Announcements',
    'Events This Week',
    'Save the Dates',
    'Contacts',
    'Missionaries',
  ])
  expect(page.querySelectorAll('.announcement')).toHaveLength(4)
  expect(page.querySelector('.announcement a')?.getAttribute('href')).toBe('https://example.com/potluck')
  expect([...page.querySelectorAll('.contacts a')].map(link => [link.textContent, link.getAttribute('href')])[3]).toEqual([
    'Stake Young Women',
    'https://directory.churchofjesuschrist.org/organizations/7654321/00000000-0000-4000-8000-000000000004',
  ])
  expect(texts(page, '.contacts .note')).toEqual(['Contact the executive secretary for appointments.'])
  expect(texts(page, '.missionaries li')).toEqual([
    'Elder Jonah Reyes, Peru Lima North Mission Home in March',
    'Sister Amelia Frost, Japan Sapporo Mission',
  ])
  expect(textOf(page.lastElementChild)).toBe(en.notOfficial)
})

test('the page is in the ward\'s language', async () => {
  const page = await render((data) => {
    data.ward.language = 'es'
  })
  expect(page.lang).toBe('es')
  expect(texts(page, '.date')).toEqual(['17 de enero de 2027'])
})

test('ward text containing HTML or template tags is displayed as text', async () => {
  const attack = '"><img src=x onerror=alert(1)><script>alert(1)</script>{{{labels}}}\' onclick=alert(1) &amp;'
  const replaceText = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(replaceText)
    if (typeof value !== 'object' || value === null) return value
    const kept = ['date', 'type', 'kind', 'role', 'timeZone', 'language', 'theme', 'display', 'images', 'unit', 'orgId', 'until', 'section']
    return Object.fromEntries(Object.entries(value).map(([key, inner]) =>
      [key, typeof inner === 'string' && !kept.includes(key) ? attack : kept.includes(key) ? inner : replaceText(inner)]))
  }
  const page = await render((data, week) => {
    Object.assign(data, replaceText({ ...data, weeks: [] }))
    Object.assign(data.display, { emptyPrayer: attack, coverSubtitle: attack, coverCaption: attack })
    Object.assign(data.labels, Object.fromEntries(Object.keys(en).map(key => [key, attack])))
    // A section item's name is from a fixed list.
    const items = week.items.map(item => item.kind === 'section' ? item : replaceText(item) as Item)
    Object.assign(week, replaceText({ officers: week.officers, sections: week.sections }), { items })
  })
  expect(page.querySelectorAll('script, [onclick], [onerror]')).toHaveLength(0)
  expect(page.querySelectorAll('img')).toHaveLength(1) // the cover
  for (const selector of ['h1', '.ward', 'figcaption', '.label', '.text', '.below', 'h2', 'h3', '.announcement', '.contacts a', '.contacts .note', '.missionaries span', '.missionaries .note']) {
    expect(textOf(page.querySelector(selector)), selector).toBe(attack)
  }
  expect(page.querySelector<HTMLElement>('.announcement')?.dataset.entry).toBe(attack)
})

test('each field has its entry id and field name', async () => {
  const page = await render()
  const field = (entry: string, name: string) => textOf(page.querySelector(`[data-entry="${entry}"][data-field="${name}"]`))
  expect(field('presiding', 'name')).toBe('Bishop Daniel Hartwell')
  expect(field('openingHymn', 'number')).toBe('#2')
  expect(field('openingHymn', 'title')).toBe('The Spirit of God')
  expect(field('openingPrayer', 'name')).toBe('Sister Clara Whitlock')
  expect(field('business', 'name')).toBe('Ward Business')
  expect(field('speaker1', 'name')).toBe('Sister Joanna Reyes')
  expect(field('speaker1', 'topic')).toBe('Finding peace in small things')
  expect(field('musicalNumber', 'performers')).toBe('Ward Choir')
  expect(field('musicalNumber', 'title')).toBe('Come, Come, Ye Saints')
  expect(field('k3f', 'label')).toBe('Narrator')
  expect(field('k3f', 'text')).toBe('Brother Elias Moreno')
  expect(field('a2', 'text')).toContain('Temple night')
  expect(field('contacts', 'label')).toBe('Bishopric')
  expect(field('missionaries', 'mission')).toBe('Peru Lima North Mission')
  expect(field('ward', 'name')).toBe('Maple Hollow Ward')
})

const hymn = (number: number | undefined, title: string): Item => ({ id: 'h', kind: 'hymn', role: 'opening', number, title })

test.each([
  ['numberAndTitle', 2, 'Title', ['Opening Hymn|#2 Title']],
  ['numberAndTitle', undefined, 'Title', ['Opening Hymn|Title']],
  ['numberAndTitle', 2, '', ['Opening Hymn|#2']],
  ['numberAndTitle', undefined, ' ', []],
  ['number', 2, 'Title', ['Opening Hymn|#2']],
  ['number', undefined, 'Title', ['Opening Hymn|Title']],
  ['number', undefined, '', []],
  ['title', 2, 'Title', ['Opening Hymn|Title']],
  ['title', 2, '', ['Opening Hymn|#2']],
  ['title', undefined, '', []],
] as const)('hymns shown as %s: number %s, title %j', async (hymns, number, title, rows) => {
  expect(await renderItem(hymn(number, title), { hymns })).toEqual(rows)
})

test.each<[string, Item, string[]]>([
  ['a speaker without a topic', { id: 'x', kind: 'speaker', name: 'A' }, ['Speaker|A']],
  ['a topic without a speaker', { id: 'x', kind: 'speaker', name: '', topic: 'T' }, ['Speaker|T']],
  ['an empty speaker', { id: 'x', kind: 'speaker', name: ' ' }, []],
  ['a title without performers', { id: 'x', kind: 'musicalNumber', performers: '', title: 'T' }, ['Musical Number|T']],
  ['a custom entry without text', { id: 'x', kind: 'custom', label: 'Narrator', text: '' }, []],
  ['a custom entry without a label', { id: 'x', kind: 'custom', label: '', text: 'T' }, ['|T']],
])('%s', async (_, item, rows) => {
  expect(await renderItem(item)).toEqual(rows)
})

test('a prayer without a name shows the ward\'s text, or is hidden', async () => {
  const prayer: Item = { id: 'p', kind: 'prayer', role: 'opening', name: ' ' }
  expect(await renderItem(prayer, { emptyPrayer: 'By Invitation' })).toEqual(['Invocation|By Invitation'])
  expect(await renderItem(prayer, { emptyPrayer: undefined })).toEqual([])
})

test('prompts take the place of empty fields, and only of those', async () => {
  expect(await renderItem(hymn(undefined, ''), {}, true)).toEqual(['Opening Hymn|Add number Add title'])
  expect(await renderItem({ id: 'p', kind: 'prayer', role: 'closing' }, {}, true)).toEqual(['Benediction|Add Benediction'])
  expect(await renderItem({ id: 's', kind: 'speaker', name: 'A' }, {}, true)).toEqual(['Speaker|A|Add topic'])
  expect(await renderItem({ id: 'c', kind: 'custom', label: '', text: '' }, {}, true)).toEqual(['Add label|Add text'])

  const page = await render((_, week) => {
    week.officers = { presiding: 'A' }
  }, true)
  expect(page.querySelector('[data-entry="presiding"]')?.className).toBe('')
  const prompt = page.querySelector('[data-entry="chorister"][data-field="name"]')
  expect([prompt?.className, prompt?.textContent]).toEqual(['prompt', 'Add Chorister'])
})

test('only the officers the ward shows, and no list when all are empty', async () => {
  const some = await render((data) => {
    data.display.officers = ['chorister', 'presiding']
  })
  expect(texts(some, '.rows:first-of-type .label')).toEqual(['Presiding', 'Chorister'])
  const none = await render((_, week) => {
    week.officers = { chorister: '', presiding: ' ' }
  })
  expect(none.querySelectorAll('.rows')).toHaveLength(1)
})

test.each([
  ['generalConference', 'old text', 'No sacrament meeting: General Conference'],
  ['other', 'Snow', 'No sacrament meeting: Snow'],
  ['other', undefined, 'No sacrament meeting'],
  [undefined, undefined, 'No sacrament meeting'],
] as const)('no meeting, with reason %s and text %s', async (reason, reasonText, message) => {
  const page = await render((_, week) => {
    Object.assign(week, { type: 'noMeeting', reason, reasonText })
  })
  expect(texts(page, '.no-meeting')).toEqual([message])
  expect(page.querySelector('.rows')).toBeNull()
  expect(page.querySelectorAll('.announcements, .contacts, .missionaries')).toHaveLength(3)
})

test('empty parts are hidden', async () => {
  const page = await render((data, week) => {
    data.contacts = []
    data.missionaries = []
    data.display = { officers: [], hymns: 'title' }
    week.items = []
    week.sections = [{ id: 's', heading: 'Empty', announcements: [{ id: 'a', text: ' \n' }] }]
    week.theme.cover = 'missing'
  })
  expect([...page.children].map(part => part.className || part.localName)).toEqual(['cover', 'footer'])
  expect(page.querySelector('figure')).toBeNull()
  expect(texts(page, 'h1')).toEqual(['Maple Hollow Ward'])
})

test('a section with nothing to show is hidden, and a heading is optional', async () => {
  const page = await render((_, week) => {
    week.sections = [
      { id: 's1', announcements: [{ id: 'a1', text: 'One' }, { id: 'blank', text: '' }, { id: 'a2', text: 'Two' }] },
      { id: 's2', heading: 'Nothing', announcements: [] },
    ]
  })
  expect(texts(page, '.announcements :is(h2, h3, li)')).toEqual(['Announcements', 'One', 'Two'])
})

/** Settings with a class for each choice. A preset chooses segments instead. */
const choices = Object.entries(Theme.entries).flatMap(([setting, schema]) =>
  setting !== 'preset' && 'options' in schema ? schema.options.map(choice => [setting, choice] as const) : [])

test.each(choices)('the theme setting %s: %s reaches the page and has a style', async (setting, choice) => {
  const page = await render((_, week) => {
    Object.assign(week.theme, { [setting]: choice })
  })
  const classes = [...page.classList].filter(name => name.startsWith(`${setting}-`))
  expect(classes).toEqual([`${setting}-${choice}`])
  expect(css).toMatch(new RegExp(`\\.${setting}-${choice}\\b`))
})

test('no style is left for a choice that doesn\'t exist', () => {
  const names = choices.map(([setting, choice]) => `${setting}-${choice}`)
  const pattern = new RegExp(`\\.((?:${choices.map(([setting]) => setting).join('|')})-\\w+)`, 'g')
  expect(new Set([...css.matchAll(pattern)].map(match => match[1]))).toEqual(new Set(names))
})

test('each font is on the site with its license', () => {
  const fonts = new Set([...css.matchAll(/"([\w ]+) Variable"/g)].map(([, name = '']) => name))
  expect(fonts.size).toBeGreaterThan(0)
  for (const font of fonts) {
    expect(css).toContain(`@import "@fontsource-variable/${font.toLowerCase().replaceAll(' ', '-')}";`)
    expect(licenses).toMatch(new RegExp(`^${font}\\n(?:Copyright|©) .*\\d{4}`, 'm'))
  }
  expect(licenses).toContain('SIL OPEN FONT LICENSE Version 1.1')
})

// Worked out separately with the WCAG formula. Each text color has a contrast between 4.5 and 4.7 on white, unless the accent was already darker.
test.each([
  ['#2F5447', 'rgb(47, 84, 71)'],
  ['#000000', 'rgb(0, 0, 0)'],
  ['#767676', 'rgb(118, 118, 118)'], // the lightest gray that is dark enough
  ['#777777', 'rgb(116, 116, 116)'],
  ['#ffffff', 'rgb(117, 117, 117)'],
  ['#E0B000', 'rgb(144, 112, 0)'],
  ['#00ff00', 'rgb(0, 138, 0)'],
  ['#ffc0cb', 'rgb(144, 106, 114)'],
])('the accent %s is kept for ornaments, and text gets %s', async (accent, text) => {
  const page = await render((_, week) => {
    week.theme.accent = accent
  })
  expect(page.style.getPropertyValue('--accent')).toBe(accent)
  expect(page.style.getPropertyValue('--accent-text')).toBe(text)
})

test('the extra page shows after the contacts, with the ward\'s description for screen readers', async () => {
  expect((await render()).querySelector('.extra-page')).toBeNull()
  const page = await render((data, week) => {
    data.images.push({ id: 'map', data: 'data:image/jpeg;base64,AAAA' })
    week.theme.extraPage = 'map'
    data.display.extraPageText = 'Map of the building'
  })
  const image = page.querySelector('.contacts ~ .extra-page img')
  expect(image?.getAttribute('src')).toBe('data:image/jpeg;base64,AAAA')
  expect(image?.getAttribute('alt')).toBe('Map of the building')
})

test('a linked picture is credited at the bottom, with a link to its page, and an upload is not', async () => {
  expect((await render()).querySelector('.credit')).toBeNull()
  const page = await render((data, week) => {
    data.images.push({
      id: 'linked',
      data: 'https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default',
      page: 'https://www.churchofjesuschrist.org/media/image/an-example-picture',
      credit: 'An Example Picture, by A. Painter',
    })
    week.theme.cover = 'linked'
    week.theme.extraPage = 'linked'
  })
  expect(page.querySelector('.cover img')?.getAttribute('src')).toBe('https://www.churchofjesuschrist.org/imgs/0123abcd/full/!1200,/0/default')
  expect(page.querySelector('.cover img')?.getAttribute('referrerpolicy')).toBe('no-referrer')
  const links = [...page.querySelectorAll<HTMLAnchorElement>('footer .credit a')]
  expect(links.map(link => [link.textContent, link.href, link.rel, link.target])).toEqual([
    ['An Example Picture, by A. Painter', 'https://www.churchofjesuschrist.org/media/image/an-example-picture', 'noreferrer', '_blank'],
  ])
})

test('a picture from another site is not shown', async () => {
  const page = await render((data) => {
    Object.assign(data.images[0] ?? expect.fail('no image'), { data: 'https://example.com/cover.jpg', page: 'https://example.com/', credit: 'Elsewhere' })
  })
  expect(page.querySelector('.cover img')?.getAttribute('src')).toBe('')
  expect(page.querySelector('.credit a')?.hasAttribute('href')).toBe(false)
})

test('ornaments are hidden from screen readers', async () => {
  const ornaments = [...(await render()).querySelectorAll('svg')]
  expect(ornaments.map(ornament => ornament.getAttribute('class'))).toEqual(['flourish', 'star'])
  expect(ornaments.every(ornament => ornament.getAttribute('aria-hidden') === 'true')).toBe(true)
})

test('This Week has the announcements that have not passed, and no program', async () => {
  const [week] = sample.weeks
  if (!week) throw new Error('The sample has no week')
  const page = await renderThisWeek(sample, week, '2027-01-21')
  expect(texts(page, 'h1, .ward, .date')).toEqual(['This Week', 'Maple Hollow Ward', 'January 18 – 23, 2027'])
  expect(texts(page, '.announcement strong')).toEqual(['Temple night', 'Ward potluck'])
  expect(texts(page, '.announcement').at(-1)).toBe('The building is cleaned every Saturday at 9:00 a.m.') // it has no end date
  expect(page.querySelector('.later')?.textContent).toBe('Sunday’s program will be here once it’s published.')
  expect(page.querySelectorAll('.rows, .no-meeting')).toHaveLength(0)
  expect(page.querySelectorAll('.contacts, .missionaries')).toHaveLength(2)
  expect((await render()).querySelector('.later')).toBeNull()

  // The last day still counts.
  expect(texts(await renderThisWeek(sample, week, '2027-01-20'), '.announcement strong')).toContain('Youth activity')
  // Also after a Sunday without a meeting.
  expect((await renderThisWeek(sample, { ...week, type: 'noMeeting' }, '2027-01-21')).querySelector('.no-meeting')).toBeNull()
})

test('what is left of This Week shows above next Sunday\'s program', async () => {
  const [week] = sample.weeks
  if (!week) throw new Error('The sample has no week')
  const [events] = week.sections
  const page = await renderProgram(sample, { ...week, sections: week.sections.slice(1) }, false, events && [events])
  expect([...page.children].slice(0, 3).map(({ className }) => className)).toEqual(['cover', 'announcements this-week', 'rows'])
  expect(texts(page, '.this-week h2, .this-week h3')).toEqual(['This Week', 'Events This Week'])
  expect(texts(page, '.announcement strong')).toEqual(['Youth activity', 'Temple night', 'Ward potluck'])
})

test('the cover can come after the title and date, cut to show the part the ward chose', async () => {
  const usual = await render()
  expect([...usual.querySelectorAll('.cover > *')].map(part => part.localName).slice(0, 2)).toEqual(['figure', 'h1'])
  expect(usual.style.getPropertyValue('--cover-y')).toBe('50%')

  const page = await render((_, week) => {
    Object.assign(week.theme, { coverOrder: 'titleFirst', coverY: 20 })
  })
  expect([...page.querySelectorAll('.cover > :is(h1, p, figure)')].map(part => part.className || part.localName)).toEqual(['h1', 'ward', 'date', 'figure'])
  expect(page.querySelector('.cover')?.classList).toContain('cover-titleFirst')
  expect(page.style.getPropertyValue('--cover-y')).toBe('20%')
})
