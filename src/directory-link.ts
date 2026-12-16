import type { Contact } from './schema'

/** A contact's page in the Church directory, rebuilt from the two parts we keep. */
export function directoryLink({ unit, orgId }: Pick<Contact, 'unit' | 'orgId'>): string {
  return `https://directory.churchofjesuschrist.org/organizations/${unit}/${orgId}`
}
