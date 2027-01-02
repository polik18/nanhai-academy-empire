/** Return a cleaned copy so atlas source pixels remain immutable. */
export function cleanKeyColorMattePixels(source: Uint8ClampedArray, width: number, height: number) {
  const pixels = new Uint8ClampedArray(source)
  if (width <= 0 || height <= 0 || source.length !== width * height * 4) return pixels
  const alpha = new Uint8ClampedArray(width * height)
  for (let index = 0; index < alpha.length; index++) alpha[index] = source[index * 4 + 3]
  const matteKind = new Uint8Array(width * height)
  const strongRedMatte = (red: number, green: number, blue: number) => red > 150 && green < 100 && blue < 100 && red > green * 1.5 && red > blue * 1.5
  const redMagentaBoundary = (red: number, green: number, blue: number) => red > 135 && red > green * 1.5 && red > blue * 1.08
  const brightYellowMatte = (red: number, green: number, blue: number) => red > 170 && green > 125 && blue < 105 && red > green * 1.08 && green - blue > 110
  for (let pixel = 0; pixel < alpha.length; pixel++) {
    const offset = pixel * 4, red = source[offset], green = source[offset + 1], blue = source[offset + 2]
    if (strongRedMatte(red, green, blue) || redMagentaBoundary(red, green, blue)) matteKind[pixel] = 1
    else if (brightYellowMatte(red, green, blue)) matteKind[pixel] = 2
  }
  const exteriorMatte = new Uint8Array(width * height), matteDistance = new Uint8Array(width * height), queue = new Uint32Array(width * height)
  let head = 0, tail = 0
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const pixel = y * width + x, kind = matteKind[pixel]
    if (alpha[pixel] === 0 || kind === 0) continue
    let transparentNeighbors = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx === 0 && dy === 0) || x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue
      if (alpha[(y + dy) * width + x + dx] === 0) transparentNeighbors++
    }
    // A red/magenta key needs one transparent edge neighbor. Yellow is more
    // conservative so enclosed bronze details do not get mistaken for matte.
    if (transparentNeighbors >= (kind === 2 ? 2 : 1)) {
      exteriorMatte[pixel] = 1
      matteDistance[pixel] = 1
      queue[tail++] = pixel
    }
  }
  // Remove a bounded band of connected matte pixels from the transparent
  // exterior. Do not flood an entire sprite just because intentional red
  // detail touches a red key-colored fringe.
  while (head < tail) {
    const pixel = queue[head++], x = pixel % width, y = Math.floor(pixel / width), kind = matteKind[pixel], distance = matteDistance[pixel]
    pixels[pixel * 4 + 3] = 0
    if (distance >= 5) continue
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue
      const neighbor = (y + dy) * width + x + dx
      if (exteriorMatte[neighbor] || matteKind[neighbor] !== kind) continue
      exteriorMatte[neighbor] = 1
      matteDistance[neighbor] = distance + 1
      queue[tail++] = neighbor
    }
  }
  // Lossy WebP encoding can leave a detached semi-transparent red/yellow
  // fringe just inside the transparent contour. It is not 4-connected to a
  // fully transparent pixel, so the exterior flood above cannot reach it.
  // These sprites are opaque artwork; a non-opaque pixel carrying one of the
  // known key colors is matte contamination, while opaque interior details
  // remain untouched.
  for (let pixel = 0; pixel < alpha.length; pixel++) {
    if (alpha[pixel] > 0 && alpha[pixel] < 255 && matteKind[pixel] !== 0) pixels[pixel * 4 + 3] = 0
  }
  // Some opaque red key pixels are separated from transparency by a thin
  // anti-aliased WebP fringe with non-key RGB values. Remove only red/magenta
  // candidates in the first four pixels around transparent space; the normal
  // silhouette colors and distant interior red details are left alone.
  const edgeDistance = new Uint8Array(width * height), edgeQueue = new Uint32Array(width * height)
  head = 0; tail = 0
  for (let pixel = 0; pixel < alpha.length; pixel++) if (alpha[pixel] === 0) { edgeDistance[pixel] = 1; edgeQueue[tail++] = pixel }
  while (head < tail) {
    const pixel = edgeQueue[head++], distance = edgeDistance[pixel]
    if (distance >= 5) continue
    const x = pixel % width, y = Math.floor(pixel / width)
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue
      const neighbor = (y + dy) * width + x + dx
      if (edgeDistance[neighbor]) continue
      // Do not measure geometric distance through the opaque sprite body: a
      // legitimate red detail can sit close to transparency while remaining
      // separated from the edge by solid artwork. Follow only the lossy
      // semi-transparent contour and known matte-color pixels.
      if (alpha[neighbor] === 255 && matteKind[neighbor] === 0) continue
      edgeDistance[neighbor] = distance + 1
      edgeQueue[tail++] = neighbor
    }
  }
  for (let pixel = 0; pixel < alpha.length; pixel++) {
    const kind = matteKind[pixel]
    if (kind !== 1 || edgeDistance[pixel] < 2 || edgeDistance[pixel] > 5) continue
    const offset = pixel * 4, red = source[offset], green = source[offset + 1], blue = source[offset + 2]
    if (red > 150 && red > green * 1.5 && red > blue * 1.08) pixels[offset + 3] = 0
  }
  // Keep transparent texels colorless so high-quality canvas resampling cannot
  // pull discarded matte RGB back into the visible edge.
  for (let pixel = 0; pixel < alpha.length; pixel++) {
    const offset = pixel * 4
    if (pixels[offset + 3] !== 0) continue
    pixels[offset] = 0; pixels[offset + 1] = 0; pixels[offset + 2] = 0
  }
  return pixels
}
