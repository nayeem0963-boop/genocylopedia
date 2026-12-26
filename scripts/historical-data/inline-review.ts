// Folds the owner review build into one HTML file that opens from disk, with no server.
// Its content policy blocks every network request the page could make.
import { readFile, rm, writeFile } from 'node:fs/promises'

const folder = new URL('../../data/historical/review/owner-review/', import.meta.url)
const output = new URL('../../data/historical/review/owner-review.html', import.meta.url)
const asset = (path: string) => readFile(new URL(path, folder), 'utf8')

let html = await asset('index.html')
const script = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/)
const style = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/)
if (!script || !style) throw new Error('The build output did not have the expected script and stylesheet.')
const code = (await asset(script[1])).replace(/<\/script/gi, '<\\/script')
const css = await asset(style[1])
const policy = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">`
html = html
  .replace(script[0], '')
  .replace(/<link rel="icon"[^>]*>/, '')
  .replace('<head>', () => `<head>\n    ${policy}`)
  .replace(style[0], () => `<style>${css}</style>`)
  .replace('</body>', () => `<script type="module">${code}</script>\n  </body>`)
await writeFile(output, html)
await rm(folder, { recursive: true })
console.log('Wrote data/historical/review/owner-review.html. It contains unpublished records: keep it private.')
