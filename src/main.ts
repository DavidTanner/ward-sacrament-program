import { loadedFine, reloadOnLoadError } from './load-error'
import { messagePage } from './message-page'
import { publicPage, refreshOnNewDay } from './public-page'
import { matchRoute, type Route } from './routes'

reloadOnLoadError()
document.querySelector('#app')?.replaceChildren(await showPage(matchRoute(location.pathname, location.search)))
loadedFine()

/** Pages that only editors use are imported here when needed, to keep the public page small. */
async function showPage(route: Route): Promise<Node> {
  switch (route.page) {
    case 'home':
      return (await import('./home-page')).homePage()
    case 'privacy':
      return (await import('./privacy-page')).privacyPage()
    case 'terms':
      return (await import('./terms-page')).termsPage()
    case 'help':
      return (await import('./help-page')).helpPage()
    case 'new':
      return (await import('./new-page')).newPage()
    case 'demo':
      return (await import('./demo/demo-page')).demoPage(route.view)
    case 'ward':
      refreshOnNewDay(route.slug)
      return publicPage(route.slug)
    case 'edit':
      return (await import('./edit-page')).editPage(route.slug, route.date)
    case 'settings':
      return (await import('./settings-page')).settingsPage(route.slug)
    case 'manage':
      return (await import('./manage-page')).managePage(route.slug)
    case 'bishopric':
      return (await import('./bishopric-page')).bishopricPage(route.slug, route.date)
    case 'notFound':
      return messagePage('Page not found', 'There is no page at this address. Check it for typing mistakes.')
  }
}
