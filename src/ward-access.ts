// Finds a ward's files for the signed-in person, and shares them with others. See "Inviting an editor" in docs/google.md.
import * as v from 'valibot'
import { DRIVE, invitationLink, ROLES, share, type Role } from './create-ward'
import { chooseFiles, googleRequest } from './google'
import { button, element } from './page-elements'
import { WardFile } from './public-file'

export type WardFiles = Partial<Record<Role, string>>

/** Goes into an address, so nothing else is allowed in it. */
const Id = WardFile.entries.publicFileId
const Labeled = v.object({ id: v.string(), appProperties: v.object({ ward: v.string(), role: v.picklist(ROLES) }) })
const Permissions = v.object({
  permissions: v.array(v.object({ id: Id, type: v.string(), role: v.string(), emailAddress: v.optional(v.string()) })),
})

/**
 * The ward's files that the signed-in person can open. The first time, they choose the files in the link, after `#`.
 * Says so on the page if they can open none.
 */
export async function wardFiles(slug: string, page: HTMLElement): Promise<WardFiles> {
  const query = new URLSearchParams({
    q: `appProperties has { key='ward' and value='${slug}' } and trashed = false`,
    orderBy: 'createdTime', // the same one as createWard, if there are ever two
    fields: 'files(id,appProperties)',
  })
  const files = byRole(v.parse(v.object({ files: v.array(Labeled) }), await googleRequest(`${DRIVE}?${query.toString()}`)).files, slug)
  const link = new URLSearchParams(location.hash.slice(1))
  const missing = ROLES.flatMap((role) => {
    const id = link.get(role)
    return files[role] === undefined && v.is(Id, id) ? [id] : []
  })
  if (missing.length > 0) return { ...files, ...await choose(missing, slug, page) }
  if (files.program === undefined) page.append(element('p', '', 'You can’t open this ward’s files. Ask the bishopric to invite you.'))
  return files
}

/** Waits until the person has chosen at least one of the ward's files. */
function choose(ids: string[], slug: string, page: HTMLElement): Promise<WardFiles> {
  const note = element('p', '', 'The first time, Google asks you to choose the ward’s files. Choose all of them. If they aren’t there, ask the bishopric to invite you again.')
  return new Promise((resolve) => {
    const open = button('Choose the files', () => {
      open.disabled = true
      chooseFiles(ids).then(async (chosen) => {
        const answers = await Promise.all(chosen.filter(id => v.is(Id, id)).map(id => googleRequest(`${DRIVE}/${id}?fields=id,appProperties`)))
        const files = byRole(answers.filter(answer => v.is(Labeled, answer)), slug)
        if (Object.keys(files).length === 0) return
        note.remove()
        open.remove()
        resolve(files)
      }).catch((error: unknown) => {
        console.error(error)
        note.textContent = 'Can’t reach Google. Check your internet connection and try again.'
      }).finally(() => {
        open.disabled = false
      })
    })
    page.append(note, open)
  })
}

/** Only the ward's own files, and the first of each role. */
function byRole(files: v.InferOutput<typeof Labeled>[], slug: string): WardFiles {
  const found: WardFiles = {}
  for (const { id, appProperties } of files) {
    if (appProperties.ward === slug) found[appProperties.role] ??= id
  }
  return found
}

/** Each person the files are shared with, by email, with the id of their permission on each file. Leaves out the app's account, which owns the files. */
export async function people(files: WardFiles): Promise<Map<string, Map<Role, string>>> {
  const found = new Map<string, Map<Role, string>>()
  for (const role of ROLES) {
    const file = files[role]
    if (file === undefined) continue
    const answer = await googleRequest(`${DRIVE}/${file}/permissions?pageSize=100&fields=permissions(id,type,role,emailAddress)`)
    for (const { id, type, role: access, emailAddress } of v.parse(Permissions, answer).permissions) {
      if (type !== 'user' || access === 'owner' || emailAddress === undefined) continue
      const email = emailAddress.toLowerCase()
      found.set(email, (found.get(email) ?? new Map<Role, string>()).set(role, id))
    }
  }
  return found
}

/** Shares Program and Public, and Bishopric too if `bishopric`. Google sends one email, with the link to choose them. */
export async function invite(slug: string, files: WardFiles, email: string, bishopric: boolean): Promise<void> {
  // In ROLES order, so Program, which sends the email, is last.
  const shared = Object.fromEntries(ROLES.flatMap((role) => {
    const id = files[role]
    return id === undefined || (role === 'bishopric' && !bishopric) ? [] : [[role, id]]
  }))
  const roles = Object.keys(shared)
  for (const [role, id] of Object.entries(shared)) {
    const message: Record<string, string> = role === 'program'
      ? { sendNotificationEmail: 'true', emailMessage: `You can now edit your ward’s sacrament meeting program. Open this link, and choose ${roles.length === 3 ? 'all three' : 'both'} files when it asks: ${invitationLink(slug, shared)}` }
      : { sendNotificationEmail: 'false' }
    await share(id, { type: 'user', role: 'writer', emailAddress: email }, message)
  }
}

/** Removes the person from every one of the ward's files they were on. */
export async function remove(files: WardFiles, access: Map<Role, string>): Promise<void> {
  for (const [role, permission] of access) {
    await googleRequest(`${DRIVE}/${files[role] ?? ''}/permissions/${permission}`, 'DELETE')
  }
}
