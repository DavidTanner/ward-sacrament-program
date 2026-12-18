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
