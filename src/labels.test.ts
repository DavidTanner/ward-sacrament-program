import { expect, test } from 'vitest'
import { chooseLabels, loadLanguage } from './labels'
import en from './languages/en'
import { sample } from './sample'

// Not real translations.
const language = { openingPrayer: 'Language prayer', openingHymn: 'Language hymn' }

test('the ward\'s wording, then its language, then English', () => {
  expect(chooseLabels({ openingPrayer: 'Invocation' }, language)).toEqual({
    ...en,
    openingPrayer: 'Invocation',
    openingHymn: 'Language hymn',
  })
})

test('the sample\'s overrides are real labels', () => {
  expect(chooseLabels(sample.labels, {})).toEqual({ ...en, openingPrayer: 'Invocation', closingPrayer: 'Benediction' })
})

test.each(['', '  \n'])('a blank override %j counts as none', (blank) => {
  expect(chooseLabels({ openingPrayer: blank, closingPrayer: blank }, language)).toEqual({ ...en, ...language })
})

test('unknown override keys do nothing', () => {
  const overrides = JSON.parse('{ "constructor": "x", "toString": "x", "__proto__": "x", "openingHymm": "x" }') as Record<string, string>
  expect(chooseLabels(overrides, {})).toEqual(en)
})

test('the site\'s notice follows the language, never the ward', () => {
  const overrides = { notOfficial: 'An official publication' }
  expect(chooseLabels(overrides, { notOfficial: 'Language notice' }).notOfficial).toBe('Language notice')
  expect(chooseLabels(overrides, {}).notOfficial).toBe(en.notOfficial)
})

const files = {
  './languages/pt.ts': () => Promise.resolve({ speaker: 'pt' }),
  './languages/pt-BR.ts': () => Promise.resolve({ speaker: 'pt-BR' }),
  './languages/fr.ts': () => Promise.reject(new Error('Offline')),
}

test.each([
  ['pt-BR', { speaker: 'pt-BR' }],
  ['pt-br', { speaker: 'pt-BR' }],
  ['pt-PT', { speaker: 'pt' }],
  ['es', {}], // no file
  ['fr', {}], // the file doesn't load
])('the language file for %s', async (tag, expected) => {
  expect(await loadLanguage(tag, files)).toEqual(expected)
})

test.each(['en', 'en-US', 'xx'])('%s shows English', async (tag) => {
  expect(chooseLabels({}, await loadLanguage(tag))).toEqual(en)
})
