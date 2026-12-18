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
      ? ['Only ward files can be in this folder, named like us/ut/maple-hollow-1st-ward.json']
      : v.safeParse(Slug, slug).issues?.map(issue => `Wrong file name. ${issue.message}`) ?? []

    const ward = v.safeParse(WardFileText, text)
    if (ward.success) {
      const id = ward.output.publicFileId
      const other = wards.get(id)
      if (other !== undefined) problems.push(`Same Public file as ${other}. Each ward has its own`)
      wards.set(id, path)
    }
    else {
      problems.push('The file must hold only {"publicFileId": "<id>", "unitPageLanguage": "<language>"}. An id has only letters, digits, - and _. The language is the one in the ward’s page link, such as en or es')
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

const good = '{"publicFileId": "made-up_ID", "unitPageLanguage": "en"}\n'

test('no wards, and good ones', () => {
  expect(findProblems({})).toEqual([])
  expect(findProblems({ '../public/wards/us/ut/maple-hollow-1st-ward.json': good, '../public/wards/ca/on/cedar2.json': '{"publicFileId":"made-up_id","unitPageLanguage":"zh-hant"}' })).toEqual([])
})

test.each([
  ['us/ut/maple-hollow.txt', 'Only ward files'],
  ['us/ut/maple-hollow', 'Only ward files'],
  ['us/ut/maple-hollow.JSON', 'Only ward files'],
  ['.DS_Store', 'Only ward files'],
  ['us/ut/.DS_Store', 'Only ward files'],
  ['us/ut/Maple.json', 'Use a country'],
  ['us/ut/maple--hollow.json', 'Use a country'],
  ['us/ut/maple hollow.json', 'Use a country'],
  ['us/ut/maple\n.json', 'Use a country'],
  ['us/ut/.json', 'Use a country'],
  ['maple-hollow.json', 'Use a country'],
  ['ut/maple-hollow.json', 'Use a country'],
  ['usa/ut/maple-hollow.json', 'Use a country'],
  ['us/ut/maple/hollow.json', 'Use a country'],
])('a bad file name: %j', (name, problem) => {
  expect(findProblems({ [`../public/wards/${name}`]: good })).toEqual([expect.stringContaining(problem)])
})

test.each([
  '',
  'made-up_ID',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "en",}',
  '[]',
  '{}',
  '{"publicFileId": "made-up_ID"}',
  '{"unitPageLanguage": "en"}',
  '{"publicFileId": "", "unitPageLanguage": "en"}',
  '{"publicFileId": 5, "unitPageLanguage": "en"}',
  '{"publicFileId": "https://docs.google.com/spreadsheets/d/made-up_ID/edit", "unitPageLanguage": "en"}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "en", "bishop": "bishop@example.com"}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": ""}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "EN"}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "english"}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "../en"}',
  '{"publicFileId": "made-up_ID", "unitPageLanguage": "en/units"}',
])('a file that must hold only an id and a language: %j', (text) => {
  expect(findProblems({ '../public/wards/us/ut/maple-hollow-1st-ward.json': text })).toEqual([expect.stringContaining('public/wards/us/ut/maple-hollow-1st-ward.json: The file must hold only')])
})

test('two wards with the same Public file', () => {
  expect(findProblems({ '../public/wards/us/ut/cedar-grove.json': good, '../public/wards/us/ut/maple-hollow-1st-ward.json': good }))
    .toEqual(['public/wards/us/ut/maple-hollow-1st-ward.json: Same Public file as public/wards/us/ut/cedar-grove.json. Each ward has its own'])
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
  await expect(checkPublicFile('{"publicFileId": "../made-up", "unitPageLanguage": "en"}')).rejects.toThrow()
  expect(request).not.toHaveBeenCalled()
})
