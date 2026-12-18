// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { conductingView } from './conducting-view'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'

const choose = (control: HTMLInputElement | HTMLSelectElement | null, value: string) => {
  if (!control) expect.fail('no list')
  control.value = value
  control.dispatchEvent(new Event('change'))
}

test('shows who presides and leads the music, and changes with the week and the scripts', async () => {
  const program = sampleProgram()
  const display = program.Config.get('display')?.[0]
  if (display?.id === 'display') program.Config.set('display', [{ ...display, officers: [] }]) // hidden on the program only
  const view = await conductingView(program, sampleBishopric(), '2027-01-14')
  expect([...view.querySelectorAll('dd')].map(({ textContent }) => textContent)).toEqual(['Bishop Daniel Hartwell', 'Sister Lena Marsh', 'Brother Theo Vance'])
  expect(view.querySelector('.say')?.textContent).toContain('I am Brother Owen Pruitt')
  expect(view.querySelector('ul.say')?.textContent).toBe('Sister Ruth Calloway, Primary teacher')
  expect([...view.querySelectorAll('.direction')].map(({ textContent }) => textContent)).toEqual(['Pause'])

  choose(view.querySelector('.week-bar select'), '') // the scripts
  expect(view.querySelector('.say')?.textContent).toContain('Welcome to sacrament meeting')

  choose(view.querySelector('.week-picker input'), 'April 4, 2027')
  expect(view.querySelector('.conducting-page')?.textContent).toContain('No sacrament meeting')
  view.querySelector<HTMLElement>('[aria-label="Previous week"]')?.click()
  expect(view.querySelector<HTMLInputElement>('.week-picker input')?.value).toBe('March 28, 2027')
  expect(view.querySelector('.conducting-steps')).not.toBeNull()
  view.querySelector<HTMLElement>('[aria-label="Next week"]')?.click()
  expect(view.querySelector('.conducting-steps')).toBeNull()
})
