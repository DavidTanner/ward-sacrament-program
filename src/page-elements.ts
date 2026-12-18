// Small pieces that the editor pages share.
import { addDays, formatDate } from './dates'

export function element(name: string, className = '', text = ''): HTMLElement {
  const created = document.createElement(name)
  if (className) created.className = className
  created.textContent = text
  return created
}

export function labelled(text: string, control: HTMLElement): HTMLElement {
  const label = element('label', '', text)
  label.append(control)
  return label
}

export function button(text: string, onClick: () => void): HTMLButtonElement {
  const created = document.createElement('button')
  created.type = 'button'
  created.textContent = text
  created.addEventListener('click', onClick)
  return created
}

/** The saved weeks, and `weeks` Sundays from `first`, which is chosen. */
export function sundaySelect(saved: Iterable<string>, first: string, language: string, weeks = 12): HTMLSelectElement {
  const select = document.createElement('select')
  select.setAttribute('aria-label', 'Sunday')
  const next = Array.from({ length: weeks }, (_, index) => addDays(first, index * 7))
  for (const sunday of new Set([...saved, ...next].sort())) select.add(new Option(formatDate(sunday, language), sunday))
  select.value = first
  return select
}

/**
 * Previous week, a box for the Sunday, and next week. The box suggests the saved weeks and `weeks` Sundays from `first`,
 * and takes one of those or an ISO date of a Sunday. `choose` opens a Sunday, and the page calls `show` once it's open.
 */
export function weekPicker(saved: Iterable<string>, first: string, language: string, weeks: number, choose: (sunday: string) => void): { picker: HTMLElement, show: (sunday: string) => void } {
  let current = first
  const picker = element('span', 'week-picker')
  // Kept short: a long datalist once drew over the whole page while typing on Chrome for Android.
  const list = document.createElement('datalist')
  list.id = `sundays-${crypto.randomUUID()}`
  const next = Array.from({ length: weeks }, (_, index) => addDays(first, index * 7))
  const sundays = [...new Set([...saved, ...next])].sort()
  list.append(...sundays.map(sunday => new Option(formatDate(sunday, language))))
  const labels = new Map(sundays.map(sunday => [formatDate(sunday, language).toLowerCase(), sunday]))
  const box = document.createElement('input')
  box.setAttribute('list', list.id)
  box.setAttribute('aria-label', 'Sunday')
  const error = element('output', 'field-error')
  error.id = `${list.id}-error`
  box.setAttribute('aria-describedby', error.id)
  box.addEventListener('change', open)
  // Empty while typing, so the browser suggests every Sunday, not only the one already in the box.
  box.addEventListener('focus', () => {
    box.value = ''
  })
  box.addEventListener('blur', () => {
    if (!box.value.trim()) show(current)
  })
  // A suggestion picked from the list opens at once: some browsers send `change` only when the box is left.
  box.addEventListener('input', (event) => {
    const { inputType } = event
    if ((!inputType || inputType === 'insertReplacementText') && labels.has(box.value.trim().toLowerCase())) open()
  })
  const previous = button('←', () => {
    choose(addDays(current, -7))
  })
  previous.setAttribute('aria-label', 'Previous week')
  const following = button('→', () => {
    choose(addDays(current, 7))
  })
  following.setAttribute('aria-label', 'Next week')
  picker.append(previous, box, list, following, error)
  show(first)
  return { picker, show }

  function open(): void {
    const typed = box.value.trim()
    if (!typed) return // left empty: blur puts the Sunday back
    const day = new Date(typed)
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(typed) && !isNaN(day.getTime()) && day.toISOString().startsWith(typed) && day.getUTCDay() === 0 ? typed : undefined
    const sunday = labels.get(typed.toLowerCase()) ?? (typed.toLowerCase() === formatDate(current, language).toLowerCase() ? current : iso)
    if (sunday && sunday !== current) choose(sunday)
    else show(current)
    if (!sunday) {
      error.textContent = 'Choose a Sunday from the list'
      box.setAttribute('aria-invalid', 'true')
    }
  }

  function show(sunday: string): void {
    current = sunday
    box.placeholder = formatDate(sunday, language)
    // Still empty while focused, so a second pick is offered every Sunday too.
    box.value = document.activeElement === box ? '' : box.placeholder
    box.removeAttribute('aria-invalid')
    error.textContent = ''
  }
}
