import * as v from 'valibot'
import { autosave } from './autosave'
import type { Role } from './create-ward'
import { formatDate, todayIn } from './dates'
import { sampleProgram } from './demo/sample-program'
import { directoryLink, readDirectoryLink } from './directory-link'
import { defaultDisplay, defaultTheme, toDocument } from './draft'
import { ConfigEntry, type Season } from './entries'
import { flyer } from './flyer'
import { encodeImage } from './images'
import { chooseLabels, loadLanguage, type LabelKey } from './labels'
import en from './languages/en'
import { messagePage } from './message-page'
import { button, element } from './page-elements'
import { rebuildPublic, whyNot } from './publish'
import { renderProgram } from './render'
import { ChurchImage, ChurchPage, OfficerRole, PlainDate, type Contact, type Display, type Image, type Missionary, type Theme } from './schema'
import './settings-page.css'
import { addImage, loadEntries, loadImages, NewerFormatError } from './sheet-store'
import { invite, people, remove, wardFiles, type WardFiles } from './ward-access'

const Email = v.pipe(v.string(), v.trim(), v.email('Enter their email address'))
const CONFIG = { Config: ConfigEntry }
const NAMES: Record<string, string> = {
  officers: 'Usual chorister and accompanist',
  contacts: 'Contacts',
  missionaries: 'Missionaries',
  look: 'Look and wording',
  theme: 'Look',
  display: 'Display',
  labels: 'Labels',
  hiddenNames: 'Removed from statistics',
  flyer: 'Flyer',
}

/** Each theme choice, with the names the editor sees. */
const LOOK = {
  fonts: ['Fonts', { garamond: 'EB Garamond and Source Serif', lora: 'Lora and Source Sans' }],
  divider: ['Divider', { none: 'None', flourish: 'Flourish', star: 'Star' }],
  rows: ['Rows', { dots: 'Dot leaders', columns: 'Two columns' }],
  coverShape: ['Cover shape', { banner: 'Banner', arch: 'Arch' }],
  coverOrder: ['Cover order', { pictureFirst: 'Picture first', titleFirst: 'Title and date first' }],
  announcements: ['Announcements', { sections: 'Sections', centered: 'Centered', leadIn: 'Lead-in' }],
} satisfies { [Key in 'fonts' | 'divider' | 'rows' | 'coverShape' | 'coverOrder' | 'announcements']: [string, Record<NonNullable<Theme[Key]>, string>] }

const HYMNS = { numberAndTitle: 'Number and title', number: 'Number only', title: 'Title only' } satisfies Record<Display['hymns'], string>

export function settingsPage(slug: string): HTMLElement {
  const page = messagePage('Settings', 'Loading…')
  page.classList.add('settings')
  void wardFiles(slug, page).then(async (files) => {
    if (files.program === undefined) {
      page.querySelector('p')?.remove() // wardFiles says why
      return
    }
    const fileId = files.program
    const [loaded, images] = await Promise.all([loadEntries(fileId, CONFIG), loadImages(fileId)])
    const store = autosave({ fileId, tabs: CONFIG, loaded, title: (_tab, { id }) => NAMES[id] ?? id, onChange: draw })
    const entry = <Id extends ConfigEntry['id']>(id: Id) => store.entries('Config', id)[0] as Extract<ConfigEntry, { id: Id }> | undefined
    const standard = chooseLabels({}, await loadLanguage(entry('ward')?.language ?? 'en'))
    const preview = element('div', 'settings-preview')
    const live = element('output')
    let rebuilding = Promise.resolve()
    let drawing = 0
    /** The seasonal look being changed, or empty for the usual one. */
    let editing = ''
    let shown = parts()
    page.querySelector('p')?.replaceWith(store.bar, live)
    const printed = part('flyer', 'Search engines don’t list the program, so members find it with this. Printing this page prints only the flyer.')
    printed.append(flyer(entry('ward')?.name ?? '', slug), button('Print the flyer', () => {
      print()
    }))
    page.append(...shown, printed, whoCanEdit(slug, files))
    void showPreview()
    // The program editor links to a part, such as #contacts.
    document.getElementById(location.hash.slice(1))?.querySelector<HTMLElement>('input, button')?.focus()

    /** Shows the parts again, then focuses the element with the id `focus`. */
    function draw(focus = ''): void {
      const next = parts()
      for (const [index, part] of shown.entries()) part.replaceWith(next[index] ?? '')
      shown = next
      void showPreview()
      document.getElementById(focus)?.focus()
    }

    /** Saves some fields of a Config entry, from the defaults if the ward has none yet. */
    function change(id: 'officers' | 'theme' | 'display' | 'labels', fields: object): void {
      const starting = { officers: {}, theme: defaultTheme, display: defaultDisplay, labels: { labels: {} } }[id]
      store.edit('Config', id, id, { id, v: 0, ...starting, ...entry(id), ...fields } as ConfigEntry)
      goLive()
      void showPreview()
    }

    /** Changes a look: the usual one, or with an id a seasonal one. */
    function changeTheme(fields: Partial<Theme>, target = editing): void {
      if (target) changeSeason(season => ({ ...season, theme: { ...season.theme, ...fields } }), target)
      else change('theme', fields)
    }

    function changeSeason(update: (season: Season) => Season, target = editing): void {
      saveSeasons((entry('seasons')?.seasons ?? []).map(season => season.id === target ? update(season) : season))
    }

    function saveSeasons(seasons: Season[]): void {
      store.edit('Config', 'seasons', 'seasons', { ...entry('seasons') ?? { id: 'seasons', v: 0 }, seasons })
      goLive()
      void showPreview()
    }

    /** Saves, then rebuilds the Public file. One at a time, so an older rebuild can't finish last. */
    function goLive(): void {
      rebuilding = rebuilding.then(async () => {
        // The save bar's own Retry only saves, so this one does both.
        const reason = await store.save() ? await rebuildPublic(fileId, files.public).then(() => '', whyNot) : 'The changes aren’t saved yet.'
        live.replaceChildren(...reason ? [`Not on the public page yet. ${reason} `, button('Try again', goLive)] : [])
      })
    }

    /** The made-up week from the demo, with the ward's settings and the look being changed. */
    async function showPreview(): Promise<void> {
      const turn = ++drawing
      const sample = sampleProgram()
      const [[date, entries] = ['', []]] = sample.Weeks
      const withLook = entries.map(entry => entry.kind === 'week' ? { ...entry, look: editing } : entry)
      const data = toDocument({ ...sample, Config: store.rows('Config'), images }, date, withLook)
      const [week] = data.weeks
      if (!week) return
      const program = await renderProgram(data, week)
      if (turn === drawing) preview.replaceChildren(element('h3', '', 'Preview'), element('p', '', 'A made-up week with your ward’s settings.'), program)
    }

    function parts(): HTMLElement[] {
      return [
        officers(),
        listEditor({
          id: 'contacts',
          one: 'Contact',
          boxes: [['label', 'Name'], ['link', 'Directory link'], ['note', 'Note, optional']],
          rows: entry('contacts')?.contacts.map(contact => ({ ...contact, link: directoryLink(contact) })) ?? [],
          read: ({ link = '', note = '', ...rest }) => {
            const parts = readDirectoryLink(link)
            if (!rest.label?.trim()) return 'Add a name'
            if (!parts) return 'Paste the address of its page in the Church directory, starting with https://directory.churchofjesuschrist.org/organizations/'
            return { ...rest, label: rest.label, ...parts, ...note.trim() ? { note } : {} }
          },
          save: (contacts: Contact[]) => {
            store.edit('Config', 'contacts', 'contacts', { ...entry('contacts') ?? { id: 'contacts', v: 0 }, contacts })
            goLive()
            void showPreview()
          },
        }),
        listEditor({
          id: 'missionaries',
          one: 'Missionary',
          boxes: [['name', 'Name'], ['mission', 'Mission'], ['details', 'Details, optional', 'Anyone with the page’s link can read this.']],
          rows: entry('missionaries')?.missionaries ?? [],
          read: ({ name = '', mission = '', details = '', ...rest }) => name.trim()
            ? { ...rest, name, mission, ...details.trim() ? { details } : {} }
            : 'Add a name',
          save: (missionaries: Missionary[]) => {
            store.edit('Config', 'missionaries', 'missionaries', { ...entry('missionaries') ?? { id: 'missionaries', v: 0 }, missionaries })
            goLive()
            void showPreview()
          },
        }),
        look(),
        // Statistics are only on the conducting page.
        ...files.bishopric === undefined ? [] : [hiddenNames()],
      ]
    }

    function hiddenNames(): HTMLElement {
      const section = part('hiddenNames', 'Names removed from the speaker statistics on the conducting page. Programs before the date don’t count for them.')
      const hidden = entry('hiddenNames')
      const names = hidden?.names ?? []
      if (names.length === 0) section.append(element('p', '', 'None.'))
      for (const [index, { name, hiddenAt }] of names.entries()) {
        const row = element('p', '', `${name}, removed ${formatDate(hiddenAt, entry('ward')?.language ?? 'en')} `)
        row.append(button('Put back', () => {
          if (hidden) store.edit('Config', 'hiddenNames', 'hiddenNames', { ...hidden, names: names.filter((_, at) => at !== index) })
          draw()
          document.querySelector<HTMLElement>('#hiddenNames button')?.focus()
        }))
        section.append(row)
      }
      return section
    }

    function officers(): HTMLElement {
      const section = part('officers', 'Used every week unless a week has its own name on the program. Published weeks keep the old name until they’re published again.')
      for (const role of ['chorister', 'accompanist'] as const) {
        // An empty box is no usual name, so the program editor lists it as missing.
        section.append(textBox(standard[role], entry('officers')?.[role], (name) => {
          change('officers', { [role]: name.trim() ? name : undefined })
        }))
      }
      return section
    }

    function look(): HTMLElement {
      const seasons = entry('seasons')?.seasons ?? []
      const season = seasons.find(({ id }) => id === editing)
      const theme = season?.theme ?? { ...defaultTheme, ...entry('theme') }
      const display = { ...defaultDisplay, ...entry('display') }
      const section = part('look', 'Changes go live as soon as they’re saved.')
      const settings = element('div')

      const lookFor = document.createElement('select')
      lookFor.id = 'look-for'
      lookFor.add(new Option('Usual look', ''))
      for (const { id, name } of seasons) lookFor.add(new Option(name || 'Unnamed look', id))
      lookFor.value = editing
      lookFor.addEventListener('change', () => {
        editing = lookFor.value
        draw('look-for')
      })
      const add = button('Add a seasonal look', () => {
        const today = todayIn(entry('ward')?.timeZone ?? 'UTC', new Date())
        editing = crypto.randomUUID()
        saveSeasons([...seasons, { id: editing, name: '', from: today, to: today, yearly: true, theme }])
        draw('look-name')
      })
      const accent = document.createElement('input')
      accent.type = 'color'
      accent.value = theme.accent
      accent.addEventListener('change', () => {
        changeTheme({ accent: accent.value })
      })
      const looks = element('fieldset')
      looks.append(
        element('legend', '', 'Look'),
        element('p', '', 'A seasonal look replaces the usual one on the Sundays it covers. Where two cover the same Sunday, the shorter one is used. A week can also choose its own look in the program editor.'),
        label('Look to change', lookFor),
        add,
        ...season ? seasonFields(season) : [],
        label('Accent color', accent),
        ...Object.entries(LOOK).map(([key, [name, choices]]) => choose(name, choices, theme[key as keyof typeof LOOK] ?? 'pictureFirst', (value) => {
          changeTheme({ [key]: value })
        })),
        element('h3', '', 'Pictures'),
        element('p', '', 'Use only pictures you have the right to use: most Church artwork is copyrighted. Anyone with the page’s link can see them, so ask before showing a photo of anyone.'),
        picture('cover', 'Cover picture'),
        coverPosition(),
        picture('extraPage', 'Extra page', 'Such as a map of the building. It shows after the contacts.'),
      )
      settings.append(looks)

      const officers = element('fieldset')
      officers.append(element('legend', '', 'Officers on the program'), ...OfficerRole.options.map((role) => {
        const box = document.createElement('input')
        box.type = 'checkbox'
        box.checked = display.officers.includes(role)
        box.addEventListener('change', () => {
          const boxes = [...officers.querySelectorAll('input')]
          change('display', { officers: OfficerRole.options.filter((_, index) => boxes[index]?.checked) })
        })
        const created = element('label', 'check', standard[role])
        created.prepend(box)
        return created
      }))
      const text = (field: 'emptyPrayer' | 'coverSubtitle' | 'coverCaption' | 'extraPageText', name: string, note?: string) => textBox(name, display[field], (value) => {
        change('display', { [field]: value.trim() ? value : undefined })
      }, note)
      settings.append(
        officers,
        choose('Hymns', HYMNS, display.hymns, (hymns) => {
          change('display', { hymns })
        }),
        text('emptyPrayer', 'A prayer with no name shows'),
        text('coverSubtitle', 'Cover subtitle'),
        text('coverCaption', 'Cover caption', 'Shows only with a cover picture.'),
        text('extraPageText', 'Extra page description', 'Read aloud by screen readers in place of the picture.'),
      )

      settings.append(element('h3', '', 'Labels'), element('p', '', 'Your own wording for any label. Leave a box empty for the standard one.'))
      for (const key of Object.keys(en) as LabelKey[]) {
        if (key === 'notOfficial') continue // the site's own notice
        settings.append(textBox(standard[key], entry('labels')?.labels[key], (value) => {
          const labels = Object.entries({ ...entry('labels')?.labels, [key]: value }).filter(([, each]) => each.trim())
          change('labels', { labels: Object.fromEntries(labels) })
        }))
      }

      const columns = element('div', 'settings-look')
      columns.append(settings, preview)
      section.append(columns)
      return section

      /** When a seasonal look is used, its name, and a button to remove it. */
      function seasonFields(chosen: Season): HTMLElement[] {
        const name = textBox('Name', chosen.name, (value) => {
          changeSeason(each => ({ ...each, name: value }))
          const option = lookFor.selectedOptions[0]
          if (option) option.text = value || 'Unnamed look'
        }, 'Only editors see it.')
        name.querySelector('input')?.setAttribute('id', 'look-name')
        const dates = element('div')
        dates.hidden = chosen.easter === true
        const when = choose('When', { dates: 'Dates', easter: 'Easter Sunday, every year' }, chosen.easter ? 'easter' : 'dates', (value) => {
          changeSeason(each => ({ ...each, easter: value === 'easter' || undefined }))
          dates.hidden = value === 'easter'
        })
        const status = element('output')
        const yearly = document.createElement('input')
        yearly.type = 'checkbox'
        yearly.checked = chosen.yearly
        const every = element('label', 'check', 'Every year')
        every.prepend(yearly)
        const day = (text: string, field: 'from' | 'to') => {
          const input = document.createElement('input')
          input.type = 'date'
          input.value = chosen[field]
          return [label(text, input), input] as const
        }
        const [fromBox, from] = day('From', 'from')
        const [toBox, to] = day('To', 'to')
        dates.append(fromBox, toBox, every, status)
        dates.addEventListener('change', () => {
          // A date being typed, or a cleared one, isn't saved.
          const whole = v.is(PlainDate, from.value) && v.is(PlainDate, to.value)
          if (whole) changeSeason(each => ({ ...each, from: from.value, to: to.value, yearly: yearly.checked }))
          status.textContent = !whole ? 'Not saved: choose both dates.' : !yearly.checked && to.value < from.value ? 'It ends before it starts, so it isn’t used.' : ''
        })
        const remove = button('Remove this look', () => {
          if (!confirm(`Remove ${chosen.name || 'this look'}? Undo can’t bring it back.`)) return
          editing = ''
          saveSeasons((entry('seasons')?.seasons ?? []).filter(({ id }) => id !== chosen.id))
          draw('look-for')
        })
        return [name, when, dates, remove]
      }

      /** Phones and print cut the cover to fit: this picks which part shows. */
      function coverPosition(): HTMLElement {
        const slider = document.createElement('input')
        slider.type = 'range'
        slider.min = '0'
        slider.max = '100'
        slider.value = String(theme.coverY ?? 50)
        slider.addEventListener('change', () => {
          changeTheme({ coverY: Number(slider.value) })
        })
        const box = label('Cover picture position', slider)
        box.append(element('small', '', 'Where the picture is cut to fit, slide toward its top or its bottom to choose what shows.'))
        return box
      }

      /** A new picture is made small, or linked from the Media Library, stored as a new image, then used. */
      function picture(field: 'cover' | 'extraPage', name: string, note?: string): HTMLElement {
        const input = document.createElement('input')
        input.type = 'file'
        input.accept = 'image/*'
        const status = element('output')
        const remove = button(`Remove ${name.toLowerCase()}`, () => {
          if (!confirm(`Remove the ${name.toLowerCase()}? Undo can’t bring it back.`)) return
          changeTheme({ [field]: undefined })
          remove.hidden = true
          input.focus()
        })
        remove.hidden = !theme[field]
        input.addEventListener('change', () => void upload(input.files?.[0]))
        const box = label(name, input)
        if (note) box.append(element('small', '', note))

        const linked = element('details')
        const [address, page, credit] = [document.createElement('input'), document.createElement('input'), document.createElement('input')]
        credit.maxLength = 1000
        const addressBox = label('Picture address', address)
        addressBox.append(element('small', '', 'Right-click or long-press the picture, then choose Copy Image Address.'))
        linked.append(
          element('summary', '', 'Or use a picture from the Church’s Media Library'),
          element('p', '', 'This app can’t tell which pictures are free to use. Use only pictures the Media Library lets you download for Church use: most other Church artwork is copyrighted. The credit and a link to the picture’s page show at the bottom of the program.'),
          addressBox,
          label('Its page in the Media Library', page),
          label('Credit, as shown on that page', credit),
          button('Use this picture', () => {
            const image = { data: address.value.trim(), page: page.value.trim(), credit: credit.value.trim() }
            if (!v.is(ChurchImage, image.data)) status.textContent = 'Not saved: the picture address must start with https://www.churchofjesuschrist.org/imgs/'
            else if (!v.is(ChurchPage, image.page)) status.textContent = 'Not saved: the page address must start with https://www.churchofjesuschrist.org/'
            else if (!image.credit) status.textContent = 'Not saved: copy the credit from the picture’s page.'
            else void store(image)
          }),
        )
        const group = element('div', 'picture')
        group.append(box, linked, remove, status)
        return group

        async function upload(file: File | undefined): Promise<void> {
          if (!file) return
          const target = editing // the editor may choose another look meanwhile
          input.value = '' // so the same file can be chosen again
          status.textContent = 'Getting the picture ready…'
          const data = await encodeImage(file).catch((error: unknown) => {
            console.error(error)
            return null
          })
          if (!data) {
            status.textContent = data === null
              ? 'Not saved: this browser can’t open that file. Try a JPEG or PNG picture.'
              : 'Not saved: this picture can’t be made small enough. Try another one.'
            return
          }
          await store({ data }, target)
        }

        async function store(image: Omit<Image, 'id'>, target = editing): Promise<void> {
          try {
            const id = await addImage(fileId, image)
            images.push({ id, ...image })
            changeTheme({ [field]: id }, target)
            status.textContent = ''
            remove.hidden = false
          }
          catch (error) {
            console.error(error)
            status.textContent = 'Not saved. Check your internet connection and try again.'
          }
        }
      }
    }
  }).catch((error: unknown) => {
    console.error(error)
    page.replaceWith(error instanceof NewerFormatError
      ? messagePage('Please reload this page', 'This ward was saved by a newer version of the app. Reload the page to get it.')
      : messagePage('Can’t load the settings', 'Check your internet connection, then reload this page.'))
  })
  return page
}

type Row = Record<string, string | undefined>

interface List<T extends object> {
  /** Also the part of the address that opens it, such as #contacts. */
  id: string
  /** One entry, such as "Contact". */
  one: string
  /** The field, its name, and a note beside it. */
  boxes: [field: string, name: string, note?: string][]
  rows: Row[]
  /** One row as it is saved, or what is wrong with it. */
  read: (row: Row) => T | string
  save: (list: T[]) => void
}

/**
 * A list the ward keeps in Settings. It saves when the editor leaves a box they changed, because it goes live,
 * and asks before removing, because Undo doesn't cover Settings.
 */
function listEditor<T extends object>({ id, one, boxes, rows: start, read, save }: List<T>): HTMLElement {
  let rows = start
  const section = part(id, 'Shown on every week’s program. Changes go live as soon as they’re saved.')
  const list = element('div')
  section.append(list)
  list.addEventListener('change', commit)
  draw()
  return section

  /** Shows what is wrong in its row. Rows with empty boxes aren't saved. A row can hold other fields, which may not be text. */
  function commit(): void {
    const entries = rows.map(row => boxes.some(([field]) => row[field]?.trim()) ? read(row) : undefined)
    for (const [index, entry] of entries.entries()) {
      const status = list.children[index]?.querySelector('output')
      if (status) status.textContent = typeof entry === 'string' ? `Not saved: ${entry}` : ''
    }
    if (!entries.some(entry => typeof entry === 'string')) save(entries.filter(entry => typeof entry === 'object'))
  }

  function set(next: Row[], index: number, focus?: string): void {
    rows = next
    draw()
    commit()
    const group = list.children[index]
    const pressed = [...group?.querySelectorAll('button') ?? []].find(({ textContent }) => textContent === focus)
    ;(pressed ?? group?.querySelector('input') ?? list.querySelector('button'))?.focus()
  }

  function draw(): void {
    list.replaceChildren(...rows.map((row, index) => {
      const name = `${one} ${String(index + 1)}`
      const group = element('div')
      group.setAttribute('role', 'group')
      group.setAttribute('aria-label', name)
      for (const [field, text, note] of boxes) {
        const box = document.createElement('input')
        box.value = row[field] ?? ''
        box.addEventListener('input', () => {
          rows = rows.map((each, at) => at === index ? { ...each, [field]: box.value } : each)
        })
        const label = element('label', '', text)
        label.append(box, ...note ? [element('small', '', note)] : [])
        group.append(label)
      }
      group.append(element('output'))
      const move = (text: string, to: number) => button(text, () => {
        const next = rows.filter((_, at) => at !== index)
        next.splice(to, 0, rows[index] ?? row)
        set(next, to, text)
      })
      group.append(
        ...index > 0 ? [move('Move up', index - 1)] : [],
        ...index < rows.length - 1 ? [move('Move down', index + 1)] : [],
        button('Remove', () => {
          const shown = rows[index]?.[boxes[0]?.[0] ?? '']?.trim() || name
          if (confirm(`Remove ${shown}? Undo can’t bring it back.`)) set(rows.filter((_, at) => at !== index), Math.max(0, index - 1))
        }),
      )
      return group
    }), button(`Add ${one.toLowerCase()}`, () => {
      set([...rows, {}], rows.length)
    }))
  }
}

function whoCanEdit(slug: string, files: WardFiles): HTMLElement {
  const section = element('section')
  const table = element('table')
  const form = document.createElement('form')
  form.noValidate = true // Email checks it, and says more
  const email = document.createElement('input')
  email.type = 'email'
  email.autocomplete = 'off'
  const access = document.createElement('select')
  access.add(new Option('Program', 'program'))
  // Only someone who can open the conducting page can share it.
  if (files.bishopric !== undefined) access.add(new Option('Program and conducting page', 'bishopric'))
  const status = element('output')
  form.append(label('Email', email), label('Can open', access), element('button', '', 'Invite'), status)
  section.append(element('h2', '', 'Who can edit'), element('p', '', 'People invited to update the weekly program or conducting page.'), table, form)

  /** Runs one change to Google, then shows the list again. */
  function run(text: string, change: () => Promise<void>) {
    form.inert = true
    table.inert = true
    status.textContent = text
    // The list is shown again even after a failure, so a half-done removal can be tried again.
    change().finally(show).then(() => {
      status.textContent = ''
    }, (error: unknown) => {
      console.error(error)
      status.textContent = `It didn’t finish. Check your internet connection and try again.\n${String(error)}`
    }).finally(() => {
      form.inert = false
      table.inert = false
    })
  }

  async function show() {
    const rows = [...await people(files)].map(([person, on]) => row('td', person, canOpen(on), button('Remove', () => {
      if (confirm(`Remove ${person} from all of the ward’s files?`)) run(`Removing ${person}…`, () => remove(files, on))
    })))
    table.replaceChildren(row('th', 'Email', 'Can open', ''), ...rows)
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault()
    const address = v.safeParse(Email, email.value)
    if (!address.success) {
      status.textContent = address.issues.map(({ message }) => message).join('\n')
      return
    }
    run(`Inviting ${address.output}…`, async () => {
      await invite(slug, files, address.output, access.value === 'bishopric')
      email.value = ''
    })
  })
  run('Loading…', () => Promise.resolve())
  return section
}

function canOpen(on: Map<Role, string>): string {
  return on.has('bishopric') ? 'Program and conducting page' : 'Program'
}

function row(cell: 'th' | 'td', ...contents: (string | Node)[]): HTMLElement {
  const created = element('tr')
  created.append(...contents.map((content) => {
    const each = element(cell)
    each.append(content)
    return each
  }))
  return created
}

function label(text: string, control: HTMLElement): HTMLElement {
  const created = element('label', '', text)
  created.append(control)
  return created
}

/** A part of the page, such as #contacts, with its heading and a note. */
function part(id: string, note: string): HTMLElement {
  const section = element('section')
  section.id = id
  section.append(element('h2', '', NAMES[id] ?? id), element('p', '', note))
  return section
}

/** Saves when the editor leaves the box, because settings go live. */
function textBox(text: string, value: string | undefined, save: (value: string) => void, note?: string): HTMLElement {
  const box = document.createElement('input')
  box.value = value ?? ''
  box.addEventListener('change', () => {
    save(box.value)
  })
  const created = label(text, box)
  if (note) created.append(element('small', '', note))
  return created
}

function choose(text: string, choices: Record<string, string>, value: string, save: (value: string) => void): HTMLElement {
  const select = document.createElement('select')
  for (const [key, name] of Object.entries(choices)) select.add(new Option(name, key))
  select.value = value
  select.addEventListener('change', () => {
    save(select.value)
  })
  return label(text, select)
}
