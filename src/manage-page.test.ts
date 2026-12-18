// @vitest-environment jsdom
import { expect, test, vi } from 'vitest'
import { managePage } from './manage-page'
import { matchRoute } from './routes'
import { wardFiles } from './ward-access'

vi.mock('./google', () => ({}))
vi.mock('./ward-access', () => ({ wardFiles: vi.fn() }))

const SLUG = 'us/ut/maple-hollow-1st-ward'

async function linksFor(files: Awaited<ReturnType<typeof wardFiles>> | Error) {
  vi.mocked(wardFiles).mockImplementation(() => files instanceof Error ? Promise.reject(files) : Promise.resolve(files))
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const page = managePage(SLUG)
  await vi.waitUntil(() => !page.textContent.includes('Loading…'))
  return [...page.querySelectorAll('a')].map(a => `${a.textContent} ${a.getAttribute('href') ?? ''}`)
}

test('the bishopric gets every page, an editor only those they can edit', async () => {
  expect(matchRoute(`/${SLUG}/manage`, '')).toEqual({ page: 'manage', slug: SLUG })
  const all = [
    `Program editor /${SLUG}/edit`,
    `Conducting page /${SLUG}/bishopric`,
    `Settings /${SLUG}/settings`,
    `Published program /${SLUG}`,
  ]
  expect(await linksFor({ program: 'p', public: 'u', bishopric: 'b' })).toEqual(all)
  expect(await linksFor({ program: 'p', public: 'u' })).toEqual(all.filter(line => !line.startsWith('Conducting')))
  expect(await linksFor({})).toEqual([]) // wardFiles says they can't open the files
  expect(await linksFor(new Error('offline'))).toEqual(all)
})
