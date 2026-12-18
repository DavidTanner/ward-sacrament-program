/// <reference types="node" />
// Runs after `vite build`: writes dist/sw.js, the conducting page's service worker, with this release's files.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { serviceWorker } from './src/service-worker.ts'

const files = (await readdir('dist/assets')).map(name => `/assets/${name}`)
const page = await readFile('dist/index.html', 'utf8')
const release = createHash('sha256').update(page).update(files.join()).digest('hex').slice(0, 12)
// Node has taken out the types, so the function's text is plain JavaScript.
await writeFile('dist/sw.js', `(${serviceWorker.toString()})(self, ${JSON.stringify(files)}, '${release}')\n`)
