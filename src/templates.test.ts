// @vitest-environment jsdom
import Mustache from 'mustache'
import { expect, test } from 'vitest'

const templates = import.meta.glob<string>('./**/*.html', { query: '?raw', import: 'default', eager: true })

// Attributes where ward text can do no harm. Any other, such as href, src, style or srcdoc, is set in code.
const SAFE_ATTRIBUTE = /^(?:data-[\w-]+|class|datetime)$/

/** What breaks the template rules in docs/architecture.md. */
function findProblems(template: string): string[] {
  // Only {{name}}, {{#name}}, {{^name}} and {{/name}}: no unescaped output, partials or changed delimiters.
  const tags = template.match(/\{\{(?!(?:[#^/]?\w+(?:\.\w+)*|\.)\}\}).{0,20}/gs) ?? []

  // Put in text with a space, which becomes an attribute of its own inside a tag unless it is in quotes.
  const page = document.createElement('template')
  page.innerHTML = template.replace(/\{\{[#^/].*?\}\}/gs, 'x on-section ').replace(/\{\{.*?\}\}/gs, 'x on-value ')
  const attributes = [...page.content.querySelectorAll('*')].flatMap(element => [...element.attributes])
    .filter(({ name, value }) => name.startsWith('on') || value.includes('on-section') || (value.includes('on-value') && !SAFE_ATTRIBUTE.test(name)))
    .map(({ name, value }) => `${name}="${value}"`)

  // Escaping is for HTML text, not for code. A nested template isn't searched above.
  const elements = [...page.content.querySelectorAll('script, style, template')].map(element => element.outerHTML)
  return [...tags, ...attributes, ...elements]
}

test('there are templates to check', () => {
  expect(Object.keys(templates)).toContain('./templates/program.html')
})

test.each(Object.entries(templates))('%s follows the rules', (_, template) => {
  expect(findProblems(template)).toEqual([])
  expect(() => Mustache.parse(template)).not.toThrow()
})

test.each([
  '<p>{{{text}}}</p>',
  '<p>{{&text}}</p>',
  '<p>{{& text }}</p>',
  '<p>{{\n&text}}</p>',
  '{{=<% %>=}}<p><%& text %></p>',
  '{{> other}}',
  '{{>other}}',
  '<a href="{{link}}">x</a>',
  '<a HREF=\'{{link}}\'>x</a>',
  '<a href="https://example.com/{{path}}">x</a>',
  '<a title=">" href="{{link}}">x</a>',
  '<a\nhref\n=\n"{{link}}">x</a>',
  '<svg><a xlink:href="{{link}}">x</a></svg>',
  '<img src="{{image}}">',
  '<img src={{image}}>',
  '<iframe srcdoc="{{text}}"></iframe>',
  '<form action="{{link}}"></form>',
  '<p style="color: {{color}}">x</p>',
  '<p onclick="show({{id}})">x</p>',
  '<p onclick="show()">x</p>',
  '<p class={{style}}>x</p>',
  '<p data-entry={{id}}>x</p>',
  '<p {{attributes}}>x</p>',
  '<{{tag}}>x</{{tag}}>',
  '<a {{#link}}href="{{link}}"{{/link}}>x</a>',
  '<p class="{{#a}}">{{/a}}" title="x">x</p>',
  '<script>{{code}}</script>',
  '<style>{{css}}</style>',
  '<template><a href="{{link}}">x</a></template>',
])('the check finds %j', (template) => {
  expect(findProblems(template)).not.toEqual([])
})
