// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { conductingView } from './conducting-view'
import { sampleBishopric } from './demo/sample-bishopric'
import { sampleProgram } from './demo/sample-program'

const choose = (view: HTMLElement, select: number, value: string) => {
  const list = view.querySelectorAll('select')[select] ?? expect.fail('no list')
  list.value = value
  list.dispatchEvent(new Event('change'))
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

  choose(view, 1, '')
  expect(view.querySelector('.say')?.textContent).toContain('Welcome to sacrament meeting')

  choose(view, 0, '2027-04-04')
  expect(view.querySelector('.conducting-page')?.textContent).toContain('No sacrament meeting')
  expect(view.querySelector('.conducting-steps')).toBeNull()
})
