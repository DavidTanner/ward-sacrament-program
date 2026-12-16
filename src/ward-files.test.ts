// Checks the ward files in this repo. See "Adding a ward" in docs/google.md.
import * as v from 'valibot'
import { afterEach, expect, test, vi } from 'vitest'
import { readPublicCsv } from './public-codec'
import { fetchPublicCsv, WardFile } from './public-file'
import { Slug } from './routes'
import { sample } from './sample'

// Everything in the folder, hidden files and subfolders too, because the site serves all of it.
const files = import.meta.glob<string>('../public/wards/**', { query: '?raw', import: 'default', eager: true, exhaustive: true })

// Only checks.yml sets this. Other wards' sheets aren't read, so one that is broken, or Google being down, blocks nobody else.
const changed = import.meta.env.CHANGED_WARDS?.split('\n').filter(path => path !== '') ?? []

const WardFileText = v.pipe(v.string(), v.parseJson(), v.strictObject(WardFile.entries))

/** What is wrong with the files, without asking Google. */
function findProblems(files: Record<string, string>): string[] {
  const wards = new Map<string, string>()
  return Object.entries(files).flatMap(([file, text]) => {
    const path = file.replace('../', '')
    const slug = /^public\/wards\/([^]*)\.json$/.exec(path)?.[1]
    const problems = slug === undefined
      ? ['Only ward files can be in this folder, named like maple-hollow.json']
      : v.safeParse(Slug, slug).issues?.map(issue => `Wrong file name. ${issue.message}`) ?? []

    const ward = v.safeParse(WardFileText, text)
    if (ward.success) {
      const id = ward.output.publicFileId
      const other = wards.get(id)
      if (other !== undefined) problems.push(`Same Public file as ${other}. Each ward has its own`)
      wards.set(id, path)
    }
    else {
      problems.push('The file must hold only {"publicFileId": "<id>"}. An id has only letters, digits, - and _')
    }
    return problems.map(problem => `${path}: ${problem}`)
  })
}

/** Throws if the ward's page couldn't show what Google sends. A new ward has nothing published yet, which is fine. */
async function checkPublicFile(text: string): Promise<void> {
  const { publicFileId } = v.parse(WardFileText, text)
  const csv = await fetchPublicCsv(publicFileId, AbortSignal.timeout(30_000)).catch((cause: unknown) => {
    throw new Error('Can’t read the Public file. Check that the id is right and that anyone with the link can view the file. If Google is down, run this check again later', { cause })
  })
  let document
  try {
    document = readPublicCsv(csv)
  }
  catch (cause) {
    throw new Error('The Public file’s data is broken. Check that the id is the Public file’s, then publish again', { cause })
  }
  if (document === 'newer') throw new Error('The Public file was published by a newer version of the app than this code. Update the branch from main')
}

test('the ward files follow the rules', () => {
  const problems = findProblems(files)
  expect(problems, problems.join('\n')).toEqual([])
})

test.each(changed)('%s: its Public file can be read', async (path) => {
  await checkPublicFile(files[`../${path}`] ?? '')
}, 40_000)

const good = '{"publicFileId": "made-up_ID"}\n'

test('no wards, and good ones', () => {
  expect(findProblems({})).toEqual([])
  expect(findProblems({ '../public/wards/maple-hollow.json': good, '../public/wards/cedar2.json': '{"publicFileId":"made-up_id"}' })).toEqual([])
})

test.each([
  ['maple-hollow.txt', 'Only ward files'],
  ['maple-hollow', 'Only ward files'],
  ['maple-hollow.JSON', 'Only ward files'],
  ['.DS_Store', 'Only ward files'],
  ['Maple.json', 'Use lowercase'],
  ['maple--hollow.json', 'Use lowercase'],
  ['maple hollow.json', 'Use lowercase'],
  ['maple\n.json', 'Use lowercase'],
  ['.json', 'Use lowercase'],
  ['utah/maple-hollow.json', 'Use lowercase'],
  ['settings.json', 'The site uses this word itself'],
])('a bad file name: %j', (name, problem) => {
  expect(findProblems({ [`../public/wards/${name}`]: good })).toEqual([expect.stringContaining(problem)])
})

test.each([
  '',
  'made-up_ID',
  '{"publicFileId": "made-up_ID",}',
  '[]',
  '{}',
  '{"publicFileId": ""}',
  '{"publicFileId": 5}',
  '{"publicFileId": "https://docs.google.com/spreadsheets/d/made-up_ID/edit"}',
  '{"publicFileId": "made-up_ID", "bishop": "bishop@example.com"}',
])('a file that must hold only an id: %j', (text) => {
  expect(findProblems({ '../public/wards/maple-hollow.json': text })).toEqual([expect.stringContaining('public/wards/maple-hollow.json: The file must hold only')])
})

test('two wards with the same Public file', () => {
  expect(findProblems({ '../public/wards/cedar-grove.json': good, '../public/wards/maple-hollow.json': good }))
    .toEqual(['public/wards/maple-hollow.json: Same Public file as public/wards/cedar-grove.json. Each ward has its own'])
})

const request = vi.fn<typeof fetch>()

function answer(response: Response) {
  vi.stubGlobal('fetch', request.mockResolvedValue(response))
}

afterEach(() => {
  vi.unstubAllGlobals()
  request.mockReset()
})

test.each([
  ['a published program', `"${JSON.stringify(sample).replaceAll('"', '""')}"`],
  ['a new ward with nothing published', ''],
])('a good Public file: %s', async (_name, csv) => {
  answer(new Response(csv))
  await checkPublicFile(good)
  expect(request.mock.calls.map(([url]) => url)).toEqual(['https://docs.google.com/spreadsheets/d/made-up_ID/export?format=csv'])
})

test.each([
  ['no such file', new Response('', { status: 404 }), 'Can’t read'],
  ['Google\'s sign-in page, for a private file', new Response('', { headers: { 'content-type': 'text/html' } }), 'Can’t read'],
  ['not JSON', new Response('Name,Phone'), 'data is broken'],
  ['not a program', new Response('{"formatVersion":1}'), 'data is broken'],
  ['a newer format', new Response('{"formatVersion":2}'), 'newer version of the app'],
])('a bad Public file: %s', async (_name, response, problem) => {
  answer(response)
  await expect(checkPublicFile(good)).rejects.toThrow(problem)
})

test('a bad id is never sent to Google', async () => {
  answer(new Response(''))
  await expect(checkPublicFile('{"publicFileId": "../made-up"}')).rejects.toThrow()
  expect(request).not.toHaveBeenCalled()
})
