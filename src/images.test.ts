// encodeImage itself needs a browser: jsdom has no canvas or createImageBitmap. The owner checks a phone photo.
import { expect, test } from 'vitest'
import { fitImage } from './images'

/** A made-up encoder whose output grows with the width and the quality. */
function encoder(bytesPerPixel: number) {
  const tries: [number, number][] = []
  const encode = (width: number, quality: number) => {
    tries.push([width, quality])
    return 'x'.repeat(Math.round(width * width * bytesPerPixel * quality))
  }
  return { tries, encode }
}

test('a large photo is made narrower and plainer until it is about 100 KB', () => {
  const { tries, encode } = encoder(0.2)
  expect(fitImage(4032, encode)?.length).toBeLessThanOrEqual(140_000)
  expect(tries).toEqual([[1200, 0.8], [1200, 0.6], [1000, 0.6]])
})

test('a small picture is never made wider', () => {
  const { tries, encode } = encoder(0.2)
  expect(fitImage(300, encode)).toBeDefined()
  expect(tries).toEqual([[300, 0.8]])
})

test('nothing when even the smallest try is too big', () => {
  expect(fitImage(4032, encoder(100).encode)).toBeUndefined()
})
