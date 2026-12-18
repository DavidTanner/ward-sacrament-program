// /demo: what a ward gets, with made-up names. Nothing is saved or sent anywhere.
import cover from '../../docs/mockups/cover.jpg?inline'
import { addDays } from '../dates'
import { renderProgram, renderThisWeek } from '../render'
import type { Route } from '../routes'
import { sample } from '../sample'
import './demo.css'
import { sampleBishopric } from './sample-bishopric'
import { sampleProgram } from './sample-program'

type View = Extract<Route, { page: 'demo' }>['view']

const views: Record<View, { path: string, name: string, about: string }> = {
  sunday: { path: '/demo', name: 'Sunday', about: 'What members see on Sunday.' },
  weekday: { path: '/demo/weekday', name: 'Weekday', about: 'What members see from Monday to Saturday.' },
  edit: { path: '/demo/edit', name: 'Editor', about: 'Where a ward fills in its program. Choose a Sunday or an item to try it. Nothing can be changed here.' },
  bishopric: { path: '/demo/bishopric', name: 'Bishopric', about: 'What the person conducting will say. Only a ward’s bishopric can open theirs. The words are examples, and nothing can be changed here.' },
  conduct: { path: '/demo/conduct', name: 'Conduct', about: 'The same words on a phone at the pulpit, one step at a time. Press Next, or tap any step.' },
}

export async function demoPage(view: View): Promise<Node> {
  document.title = `Demo: ${views[view].name} - Sacrament Meeting Program`
  const bar = document.createElement('nav')
  bar.className = 'demo-bar'
  bar.setAttribute('aria-label', 'Demo')
  for (const [key, { path, name }] of Object.entries(views)) {
    const link = document.createElement('a')
    link.href = path
    link.textContent = name
    if (key === view) link.setAttribute('aria-current', 'page')
    bar.append(link)
  }
  const about = document.createElement('p')
  about.textContent = `Demo with made-up names. ${views[view].about}`
  bar.append(about)
  const page = document.createDocumentFragment()
  page.append(bar, await showView(view))
  return page
}

async function showView(view: View): Promise<Node> {
  const data = { ...sample, images: sample.images.map(image => ({ ...image, data: cover })) }
  const [week] = data.weeks
  if (!week) throw new Error('The sample has no week')
  switch (view) {
    case 'sunday':
      return renderProgram(data, week)
    case 'weekday':
      return renderThisWeek(data, week, addDays(week.date, 1))
    case 'edit': {
      const { weekEditor } = await import('../week-editor')
      return weekEditor({ ...sampleProgram(), images: data.images }, week.date)
    }
    case 'bishopric': {
      const { conductingView } = await import('../conducting-view')
      return conductingView(sampleProgram(), sampleBishopric(), week.date)
    }
    case 'conduct': {
      const { conductPage } = await import('../conduct-page')
      return (await conductPage({ program: sampleProgram(), bishopric: sampleBishopric() }, week.date, views.bishopric.path)).page
    }
  }
}
