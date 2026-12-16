import { messagePage } from './message-page'
import { renderProgram } from './render'
import { matchRoute, type Route } from './routes'
import { sample } from './sample'

document.querySelector('#app')?.replaceChildren(await showPage(matchRoute(location.pathname, location.search)))

/** Pages that only editors use are imported here when needed, to keep the public page small. */
async function showPage(route: Route): Promise<Node> {
  switch (route.page) {
    // shortcut: placeholders, until todo 16 (home and privacy) and 31 (help).
    case 'home':
      return messagePage('Welcome', 'This page isn’t built yet.')
    case 'privacy':
      return messagePage('Privacy policy', 'This page isn’t built yet.')
    case 'help':
      return messagePage('Help', 'This page isn’t built yet.')
    case 'new':
      return (await import('./new-page')).newPage()
    case 'ward':
      return samplePage()
    case 'edit':
      return (await import('./edit-page')).editPage(route.slug)
    case 'settings':
      return (await import('./settings-page')).settingsPage(route.slug)
    case 'bishopric':
      return (await import('./bishopric-page')).bishopricPage(route.slug)
    case 'notFound':
      return messagePage('Page not found', 'There is no page at this address. Check it for typing mistakes.')
  }
}

// shortcut: the sample for every ward, until todo 14 shows the ward's own program.
async function samplePage(): Promise<Node> {
  const page = document.createDocumentFragment()
  page.append(messagePage('Sample program', 'Ward pages aren’t built yet. This is a made-up ward.'))
  const [week] = sample.weeks
  if (week) page.append(await renderProgram(sample, week))
  return page
}
