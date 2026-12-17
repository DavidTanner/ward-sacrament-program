// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { demoPage } from './demo-page'

async function show(view: Parameters<typeof demoPage>[0]): Promise<HTMLElement> {
  const page = document.createElement('div')
  page.append(await demoPage(view))
  return page
}

test('each page links to the others and says what it is', async () => {
  for (const [view, name] of [['sunday', 'Sunday'], ['weekday', 'Weekday'], ['edit', 'Editor'], ['bishopric', 'Bishopric'], ['conduct', 'Conduct']] as const) {
    const page = await show(view)
    expect([...page.querySelectorAll('.demo-bar a')].map(link => link.getAttribute('href'))).toEqual(['/demo', '/demo/weekday', '/demo/edit', '/demo/bishopric', '/demo/conduct'])
    expect(page.querySelector('[aria-current]')?.textContent).toBe(name)
    expect(page.textContent).toContain('Demo with made-up names.')
    expect(page.textContent).toMatch(/Maple Hollow Ward|Bishop Daniel Hartwell/)
  }
})

test('Sunday has the program, and the weekday page has only what is still to come', async () => {
  expect((await show('sunday')).querySelector('.program')?.textContent).toContain('The Spirit of God')
  const weekday = await show('weekday')
  expect(weekday.textContent).toContain('Temple night')
  expect(weekday.textContent).not.toContain('The Spirit of God')
})
