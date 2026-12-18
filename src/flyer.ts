import { encode } from 'uqr'
import { element } from './page-elements'

const SVG = 'http://www.w3.org/2000/svg'

/** What a ward prints so members can find its program: its name, address and a QR code that opens it. */
export function flyer(name: string, slug: string): HTMLElement {
  // The real site, also when printed from a test copy.
  const address = `https://sacrament.fyi/${slug}`
  // M still scans with a smudge or a fold. A border of 4 is the quiet zone scanners expect.
  const { data, size } = encode(address, { ecc: 'M', border: 4 })
  const svg = document.createElementNS(SVG, 'svg')
  svg.setAttribute('viewBox', `0 0 ${String(size)} ${String(size)}`)
  svg.setAttribute('role', 'img')
  svg.setAttribute('aria-label', 'QR code')
  svg.setAttribute('shape-rendering', 'crispEdges')
  const background = document.createElementNS(SVG, 'rect')
  background.setAttribute('width', String(size))
  background.setAttribute('height', String(size))
  background.setAttribute('fill', '#fff')
  const modules = document.createElementNS(SVG, 'path')
  modules.setAttribute('d', data.flatMap((row, y) => row.flatMap((dark, x) => dark ? [`M${String(x)},${String(y)}h1v1h-1z`] : [])).join(''))
  svg.append(background, modules)
  const created = element('div', 'flyer')
  created.append(element('p', 'flyer-name', name), svg, element('p', 'flyer-address', address.replace('https://', '')))
  return created
}
