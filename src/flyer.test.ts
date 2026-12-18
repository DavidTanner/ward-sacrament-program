// @vitest-environment jsdom
import { encode } from 'uqr'
import { expect, test } from 'vitest'
import { flyer } from './flyer'

test('the QR code holds exactly the ward’s public address', () => {
  const created = flyer('Maple Hollow Ward', 'us/ut/maple-hollow-1st-ward')
  const drawn = [...created.querySelector('path')?.getAttribute('d')?.matchAll(/M(\d+),(\d+)/g) ?? []].map(([, x, y]) => `${String(x)},${String(y)}`)
  const { data } = encode('https://sacrament.fyi/us/ut/maple-hollow-1st-ward', { ecc: 'M', border: 4 })
  const dark = data.flatMap((row, y) => row.flatMap((each, x) => each ? [`${String(x)},${String(y)}`] : []))
  expect(drawn).toEqual(dark)
  expect(created.textContent).toBe('Maple Hollow Wardsacrament.fyi/us/ut/maple-hollow-1st-ward')
})
