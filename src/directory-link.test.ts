import { expect, test } from 'vitest'
import { directoryLink, readDirectoryLink } from './directory-link'

const parts = { unit: '1234567', orgId: '00000000-0000-4000-8000-000000000001' }
const link = 'https://directory.churchofjesuschrist.org/organizations/1234567/00000000-0000-4000-8000-000000000001'

test('rebuilds a directory link', () => {
  expect(directoryLink(parts)).toBe(link)
})

test('reads a pasted directory link', () => {
  expect(readDirectoryLink(` ${link}/ `)).toEqual(parts)
  expect(readDirectoryLink(`${link}?lang=eng`)).toEqual(parts)
  expect(readDirectoryLink(link.replace('.org/', '.org.example.com/'))).toBeUndefined()
  expect(readDirectoryLink(link.replace('https:', 'http:'))).toBeUndefined()
  expect(readDirectoryLink(`${link}/members`)).toBeUndefined()
  expect(readDirectoryLink(link.replace('/organizations', '/x/organizations'))).toBeUndefined()
  expect(readDirectoryLink('Bishopric')).toBeUndefined()
})
