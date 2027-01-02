import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanKeyColorMattePixels } from '../src/v2/art-matte.ts'

function atlasFixture() {
  const width = 5, height = 5
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index++) pixels.set([80, 90, 80, 255], index * 4)
  const set = (x, y, rgba) => pixels.set(rgba, (y * width + x) * 4)
  set(0, 1, [0, 0, 0, 0]); set(0, 2, [0, 0, 0, 0])
  set(1, 2, [230, 20, 25, 255]); set(2, 2, [230, 20, 25, 255]); set(3, 2, [230, 20, 25, 255])
  set(1, 1, [230, 190, 40, 255]); set(2, 1, [230, 190, 40, 255])
  set(4, 4, [230, 20, 25, 255])
  return { width, height, pixels }
}

test('key-color cleanup removes exterior-connected red and yellow edge bands', () => {
  const { width, height, pixels } = atlasFixture()
  const cleaned = cleanKeyColorMattePixels(pixels, width, height)
  const alphaAt = (x, y) => cleaned[(y * width + x) * 4 + 3]
  assert.deepEqual([alphaAt(1, 2), alphaAt(2, 2), alphaAt(3, 2)], [0, 0, 0], 'thick red fringe bands should be removed through their connected pixels')
  assert.deepEqual([alphaAt(1, 1), alphaAt(2, 1)], [0, 0], 'yellow matte connected to two transparent edge pixels should be removed as a band')
  assert.equal(alphaAt(4, 4), 255, 'an isolated interior red detail must remain opaque')
  assert.equal(alphaAt(0, 1), 0, 'existing transparency must remain transparent')
  assert.equal(pixels[(2 * width + 2) * 4 + 3], 255, 'the source atlas must remain immutable')
})

test('key-color cleanup bounds connected red removal to the exterior edge band', () => {
  const width = 9, height = 3, pixels = new Uint8ClampedArray(width * height * 4)
  for (let pixel = 0; pixel < width * height; pixel++) pixels.set([70, 90, 105, 255], pixel * 4)
  pixels.set([0, 0, 0, 0], (1 * width) * 4)
  for (let x = 1; x < width; x++) pixels.set([242, 14, 19, 255], (1 * width + x) * 4)
  const cleaned = cleanKeyColorMattePixels(pixels, width, height)
  const alphaAt = x => cleaned[(1 * width + x) * 4 + 3]
  assert.deepEqual([alphaAt(1), alphaAt(2), alphaAt(5)], [0, 0, 0], 'red key fringe within five pixels of transparency should be removed')
  assert.equal(alphaAt(6), 255, 'connected red detail beyond the edge band must not be erased by an unbounded flood')
})

test('mutant matte cleanup removes detached red key residue near transparency', () => {
  const width = 9, height = 7
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let index = 0; index < width * height; index++) pixels.set([82, 91, 79, 255], index * 4)
  const set = (x, y, rgba) => pixels.set(rgba, (y * width + x) * 4)
  set(0, 2, [0, 0, 0, 0])
  set(1, 2, [105, 83, 78, 210]) // lossy edge pixel interrupts key-color connectivity
  set(2, 2, [242, 14, 19, 255]) // exterior red residue remains opaque in source
  set(1, 3, [178, 126, 83, 255]) // bronze armor near the edge is not matte
  set(7, 5, [232, 18, 24, 255]) // distant interior red detail must survive
  const cleaned = cleanKeyColorMattePixels(pixels, width, height)
  const alphaAt = (x, y) => cleaned[(y * width + x) * 4 + 3]
  assert.equal(alphaAt(2, 2), 0, 'opaque red key residue within the exterior edge band should be cleared')
  assert.deepEqual([...cleaned.slice((2 * width + 2) * 4, (2 * width + 2) * 4 + 3)], [0, 0, 0], 'cleared matte pixels should not leave RGB color for canvas resampling')
  assert.equal(alphaAt(1, 3), 255, 'opaque bronze armor next to the edge must remain solid')
  assert.equal(alphaAt(7, 5), 255, 'interior red detail away from transparency should remain opaque')
  assert.equal(pixels[(2 * width + 2) * 4 + 3], 255, 'the source atlas must remain immutable')
})
