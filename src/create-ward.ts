// Creates a ward's three files. See "Adding a ward" in docs/google.md.
import * as v from 'valibot'
import { googleRequest } from './google'
import { UnitPageLink } from './routes'
import { FORMAT_VERSION, Ward } from './schema'
import { BISHOPRIC, PROGRAM, saveEntries } from './sheet-store'

export const NewWard = v.object({
  ...Ward.entries,
  name: v.pipe(v.string(), v.trim(), v.nonEmpty('Enter the ward’s name')),
  /** Typed as the link to the ward's page on the Church's site. */
  unitPage: UnitPageLink,
  bishop: v.pipe(v.string(), v.trim(), v.email('Enter the bishop’s email address')),
})
export type NewWard = v.InferOutput<typeof NewWard>

/** Shown to the site owner as it is. */
export class SetupError extends Error {}

export const DRIVE = 'https://www.googleapis.com/drive/v3/files'
const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets'

// In the order they are shared. Only the last one sends an email, so the bishop gets one, once everything works.
export const ROLES = ['bishopric', 'public', 'program'] as const
export type Role = typeof ROLES[number]

const Created = v.object({ id: v.string() })
const Found = v.object({ files: v.array(v.object({ id: v.string(), appProperties: v.object({ role: v.string() }), parents: v.optional(v.array(v.string()), []) })) })
const Folders = v.object({ files: v.array(Created) })
const FOLDER = 'application/vnd.google-apps.folder'
const Tabs = v.object({ sheets: v.array(v.object({ properties: v.object({ sheetId: v.optional(v.number(), 0), title: v.string() }) })) })
const Permissions = v.object({
  permissions: v.array(v.object({ type: v.string(), role: v.string(), emailAddress: v.optional(v.string()) })),
})

/** Files and folders made since the page was opened, because a search may not find a new one at once. */
const made = new Map<string, string>()

/**
 * Gives the Public file's id. After a failure it can run again: it uses the files that are there, and does what is missing.
 * For a ward that is online, with that Public file, it only moves the files into the ward's folder.
 */
export async function createWard({ unitPage: { slug }, bishop, ...ward }: NewWard, online?: string): Promise<string> {
  const ids = await findOrCreate(slug, ward.name, online)
  // Its people and name may have changed since, so nothing else is checked or done.
  if (online) return ids.public
  const people = new Map<Role, v.InferOutput<typeof Permissions>['permissions']>()
  for (const role of ROLES) {
    const answer = await googleRequest(`${DRIVE}/${ids[role]}/permissions?pageSize=100&fields=permissions(type,role,emailAddress)`)
    people.set(role, v.parse(Permissions, answer).permissions)
  }
  // Otherwise a second ward with the same address would open the first ward's private files to its bishop.
  const other = [...people.values()].flat().find(({ type, role, emailAddress }) => type === 'user' && role !== 'owner' && !isSame(emailAddress, bishop))
  if (other) throw new SetupError(`The files for “${slug}” are already shared with ${other.emailAddress ?? 'someone else'}. Check the ward’s page link, or remove that person in Google Drive first.`)

  await addTabs(ids.program, [...Object.keys(PROGRAM), 'Images'])
  await addTabs(ids.bishopric, Object.keys(BISHOPRIC))
  const entry = { id: 'ward', v: 0, formatVersion: FORMAT_VERSION, ...ward }
  const [saved] = await saveEntries(ids.program, PROGRAM, [{ tab: 'Config', key: 'ward', id: 'ward', loaded: 0, entry }])
  if (saved?.status === 'conflict') {
    const { name } = v.parse(v.object({ name: v.string() }), saved.current)
    if (name !== ward.name) throw new SetupError(`The files for “${slug}” belong to “${name}”. Check the ward’s page link, or enter that name.`)
  }

  if (!people.get('public')?.some(({ type }) => type === 'anyone')) await share(ids.public, { type: 'anyone', role: 'reader' })
  for (const role of ROLES) {
    if (people.get(role)?.some(({ emailAddress }) => isSame(emailAddress, bishop))) continue
    const email: Record<string, string> = role === 'program'
      ? { sendNotificationEmail: 'true', emailMessage: `You can now edit the sacrament meeting program of ${ward.name}. Open this link, and choose all three files when it asks: ${invitationLink(slug, ids)}` }
      : { sendNotificationEmail: 'false' }
    await share(ids[role], { type: 'user', role: 'writer', emailAddress: bishop }, email)
  }
  return ids.public
}

async function findOrCreate(slug: string, name: string, online?: string): Promise<Record<Role, string>> {
  const query = new URLSearchParams({
    q: `appProperties has { key='ward' and value='${slug}' } and 'me' in owners and trashed = false`,
    orderBy: 'createdTime', // the same one every time, if there are ever two
    fields: 'files(id,appProperties,parents)',
  })
  const { files } = v.parse(Found, await googleRequest(`${DRIVE}?${query.toString()}`))
  const found = (role: Role) => files.find(({ appProperties }) => appProperties.role === role)
  if (online && (ROLES.some(role => !found(role)) || found('public')?.id !== online)) {
    throw new SetupError('This ward is already online, and this account can’t find all its files. Nothing was changed.')
  }
  const folder = await wardFolder(slug)
  const id = async (role: Role) => {
    const file = found(role)
    if (file && !file.parents.includes(folder)) {
      await googleRequest(`${DRIVE}/${file.id}?${new URLSearchParams({ addParents: folder, removeParents: file.parents.join(',') }).toString()}`, 'PATCH', {})
    }
    const key = `${slug} ${role}`
    const known = file?.id ?? made.get(key)
    if (known) return known
    // Creating and labeling in one request, so a file can't be left without its label.
    const created = v.parse(Created, await googleRequest(`${DRIVE}?fields=id`, 'POST', {
      name: `${name} - ${role === 'bishopric' ? 'Bishopric' : role === 'public' ? 'Public' : 'Program'}`,
      mimeType: 'application/vnd.google-apps.spreadsheet',
      appProperties: { ward: slug, role },
      parents: [folder],
    }))
    made.set(key, created.id)
    return created.id
  }
  return { program: await id('program'), bishopric: await id('bishopric'), public: await id('public') }
}

/** `sacrament.fyi/<country>/<state>/<name>` in the owner's My Drive, the same as the ward's address. Never shared itself. */
async function wardFolder(slug: string): Promise<string> {
  let parent = 'root'
  // A slug has only lowercase letters, digits, hyphens and slashes, so nothing in a name needs escaping in the search.
  for (const name of ['sacrament.fyi', ...slug.split('/')]) {
    const query = new URLSearchParams({
      q: `mimeType='${FOLDER}' and name='${name}' and '${parent}' in parents and 'me' in owners and trashed = false`,
      orderBy: 'createdTime',
      fields: 'files(id)',
    })
    const key = `${parent}/${name}`
    const { files } = v.parse(Folders, await googleRequest(`${DRIVE}?${query.toString()}`))
    let id = files[0]?.id ?? made.get(key)
    if (!id) {
      id = v.parse(Created, await googleRequest(`${DRIVE}?fields=id`, 'POST', { name, mimeType: FOLDER, parents: [parent] })).id
      made.set(key, id)
    }
    parent = id
  }
  return parent
}

/** A new sheet has one empty tab, named in the owner's language. */
async function addTabs(fileId: string, titles: string[]): Promise<void> {
  const { sheets } = v.parse(Tabs, await googleRequest(`${SHEETS}/${fileId}?fields=sheets.properties(sheetId,title)`))
  if (sheets.some(({ properties }) => titles.includes(properties.title))) return // one request adds them all
  await googleRequest(`${SHEETS}/${fileId}:batchUpdate`, 'POST', { requests: [
    ...titles.map(title => ({ addSheet: { properties: { title } } })),
    ...sheets.map(({ properties }) => ({ deleteSheet: { sheetId: properties.sheetId } })),
  ] })
}

export async function share(fileId: string, permission: object, parameters: Record<string, string> = {}): Promise<void> {
  await googleRequest(`${DRIVE}/${fileId}/permissions?${new URLSearchParams(parameters).toString()}`, 'POST', permission)
}

/** Has the files' ids, which open nothing by themselves, for choosing the files on the first visit. */
export function invitationLink(slug: string, ids: Record<string, string>): string {
  return `${location.origin}/${slug}/manage#${new URLSearchParams(ids).toString()}`
}

export function isSame(a: string | undefined, b: string): boolean {
  return a?.toLowerCase() === b.toLowerCase()
}
