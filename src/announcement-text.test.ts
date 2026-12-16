// @vitest-environment jsdom
import { expect, test } from 'vitest'
import { announcementText } from './announcement-text'
import { sample } from './sample'

function render(text: string) {
  const item = document.createElement('div')
  item.append(announcementText(text))
  return item
}

const link = (address: string, label = address) => `<a href="${address}">${label}</a>`

test.each([
  ['bold', '**Temple night** Friday, **6:30**', '<strong>Temple night</strong> Friday, <strong>6:30</strong>'],
  ['a link', '[Sign up](https://example.com/potluck) today', `${link('https://example.com/potluck', 'Sign up')} today`],
  ['a bare address', 'See https://example.com/a?b=1#c today', `See ${link('https://example.com/a?b=1#c')} today`],
  ['an address a phone capitalized', 'Https://example.com/a', link('https://example.com/a', 'Https://example.com/a')],
  ['a line break', 'One\nTwo', 'One<br>Two'],
  ['paragraphs', '\nOne\n\nTwo\n \n\nThree\n', 'One</p><p>Two</p><p>Three'],
  ['Windows line ends', 'One\r\n\r\nTwo', 'One\r</p><p>Two'],
  ['a link in bold', '**Go: [Sign up](https://example.com/a)**', `<strong>Go: ${link('https://example.com/a', 'Sign up')}</strong>`],
  ['bold in a link', '[**Sign** up](https://example.com/a)', link('https://example.com/a', '<strong>Sign</strong> up')],
  ['a line break in bold', '**One\nTwo**', '<strong>One<br>Two</strong>'],
  ['punctuation after an address', '(https://example.com/a). “https://example.com/b.”', `(${link('https://example.com/a')}). “${link('https://example.com/b')}.”`],
  ['parentheses in an address', 'https://example.com/a_(b) [c](https://example.com/a_(b))', `${link('https://example.com/a_(b)')} ${link('https://example.com/a_(b)', 'c')}`],
  ['bold marks in an address', 'https://example.com/**a**/b', link('https://example.com/**a**/b')],
  ['an address as its own label', '[https://example.com/a](https://example.com/a?b=1)', link('https://example.com/a?b=1', 'https://example.com/a')],
])('formats %s', (_, text, html) => {
  expect(render(text).innerHTML).toBe(`<p>${html}</p>`)
})

test.each([
  '<img src=x onerror=alert(1)><b>bold</b> &amp;',
  '[Sign up](javascript:alert(1)) javascript:alert(1)',
  '[Sign up](http://example.com) http://example.com',
  '[Sign up](data:text/html,x) [Sign up](//example.com) [Sign up](mailto:a) [Sign up](/a)',
  '[Sign up](https://) https:// https://... https://exa%mple.com',
  '[](https:example.com) [Sign up] (a)',
  'https://user@example.com https://known.example:pass@example.com/ [Sign up](https://user@example.com)',
  'https://example.com/‮gpj.exe https://example.com/a​b [Sign up](https://example.com/\u0007)',
  '[https://known.example](https://example.com) [Go to http://known.example/a](https://example.com)',
  '[https:**//known.example**](https://example.com) [https:​//known.example](https://example.com)',
  '[ ](https://example.com) [​](https://example.com)',
  '**not closed',
  '**** ** ** ***',
  '2 * 3 [a] (b) ]( )[',
])('keeps %j as plain text', (text) => {
  const item = render(text)
  expect(item.querySelectorAll('p > *')).toHaveLength(0)
  expect(item.textContent).toBe(text)
})

test('never puts a link in a link', () => {
  expect(render('[See https://example.com/a](https://example.com/b)').innerHTML)
    .toBe(`<p>${link('https://example.com/b', 'See https://example.com/a')}</p>`)
})

test('shows the real host of a lookalike address in its href', () => {
  expect(render('https://exаmple.com').querySelector('a')?.href).toBe('https://xn--exmple-4nf.com/')
})

test.each(['', ' \n\n '])('has no paragraphs for empty text %j', (text) => {
  expect(render(text).childNodes).toHaveLength(0)
})

test.each(['**', '**a', '*', '[', '[a', '[a](', '[a](https://a', '[a](https://a(', 'https://a(', 'https://', 'https://.', '(', '\n', '\n ', ' ', '**a [b](https://a) '])('is fast for %j repeated', (part) => {
  const start = performance.now()
  announcementText('https://a' + part.repeat(30_000 / part.length) + 'x')
  expect(performance.now() - start).toBeLessThan(1000)
})

test('formats the sample announcements', () => {
  const item = document.createElement('div')
  const texts = sample.weeks.flatMap(week => week.sections).flatMap(section => section.announcements).map(({ text }) => text)
  item.append(...texts.map(announcementText))
  expect(item.querySelectorAll('p')).toHaveLength(5)
  expect([...item.querySelectorAll('strong')].map(bold => bold.textContent)).toEqual(['Youth activity', 'Temple night', 'Ward potluck'])
  expect(item.querySelector('a')?.href).toBe('https://example.com/potluck')
  expect(item.textContent).not.toMatch(/\*\*|\]\(/)
})
