/** Remove magenta and antialiased magenta spill only when connected to the image edge. */
export function removeMagentaBackdrop(pixels: Uint8ClampedArray, width: number, height: number) {
  if (pixels.length !== width * height * 4) throw new Error('RGBA buffer dimensions do not match')
  const seen = new Uint8Array(width * height)
  const queue = new Uint32Array(width * height)
  let head = 0, tail = 0
  const isBackdrop = (index: number) => {
    const offset = index * 4, r = pixels[offset], g = pixels[offset + 1], b = pixels[offset + 2]
    return r > 130 && b > 130 && g < 190 && Math.abs(r - b) < 80 && Math.min(r, b) - g > 25
  }
  const add = (index: number) => {
    if (seen[index] || !isBackdrop(index)) return
    seen[index] = 1; queue[tail++] = index
  }
  for (let x = 0; x < width; x++) { add(x); add((height - 1) * width + x) }
  for (let y = 1; y < height - 1; y++) { add(y * width); add(y * width + width - 1) }
  while (head < tail) {
    const index = queue[head++], x = index % width
    pixels[index * 4 + 3] = 0
    if (x > 0) add(index - 1)
    if (x + 1 < width) add(index + 1)
    if (index >= width) add(index - width)
    if (index + width < width * height) add(index + width)
  }
}
