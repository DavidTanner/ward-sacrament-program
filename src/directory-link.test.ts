import { expect, test } from 'vitest'
import { directoryLink } from './directory-link'

test('rebuilds a directory link', () => {
  expect(directoryLink({ unit: '1234567', orgId: '00000000-0000-4000-8000-000000000001' }))
    .toBe('https://directory.churchofjesuschrist.org/organizations/1234567/00000000-0000-4000-8000-000000000001')
})
