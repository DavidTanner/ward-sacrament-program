import { parseUrl } from './announcement-text'
import type { Contact } from './schema'

const PATH = /^\/organizations\/(\d+)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/?$/

/** A contact's page in the Church directory, rebuilt from the two parts we keep. */
export function directoryLink({ unit, orgId }: Pick<Contact, 'unit' | 'orgId'>): string {
  return `https://directory.churchofjesuschrist.org/organizations/${unit}/${orgId}`
}

/** The two parts of a pasted directory link, or nothing if it isn't one. */
export function readDirectoryLink(text: string): Pick<Contact, 'unit' | 'orgId'> | undefined {
  const url = parseUrl(text.trim())
  // The origin also checks the scheme and the port.
  const [, unit, orgId] = url?.origin === 'https://directory.churchofjesuschrist.org' ? PATH.exec(url.pathname) ?? [] : []
  return unit && orgId ? { unit, orgId } : undefined
}
