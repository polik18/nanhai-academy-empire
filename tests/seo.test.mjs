import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const base = 'https://polik18.github.io/nanhai-academy-empire/'

test('GitHub Pages homepage metadata and sitemap point to one canonical game URL', async () => {
  const [html, sitemap, robots] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8'),
    readFile(new URL('../public/robots.txt', import.meta.url), 'utf8')
  ])
  assert.match(html, /<title>南海爭霸｜免費即時戰略遊戲<\/title>/)
  assert.match(html, new RegExp(`<link rel="canonical" href="${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`))
  assert.match(html, /<meta name="description" content="[^"]{60,}"/)
  assert.match(html, /property="og:title"/)
  assert.match(html, /"@type":"VideoGame"/)
  assert.match(sitemap, new RegExp(`<loc>${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<\\/loc>`))
  assert.ok(robots.includes(`Sitemap: ${base}sitemap.xml`))
})
