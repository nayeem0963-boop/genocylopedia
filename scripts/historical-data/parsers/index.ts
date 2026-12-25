// Downloaded documents are data only: nothing found in them is evaluated or executed.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { parse as parseHtml } from 'node-html-parser'
import type { Mapping, Table } from '../lib/types.ts'
import { cleanText, textExtractionProblem } from '../normalizers/bengali.ts'
import { bijoyToUnicode } from '../normalizers/bijoy.ts'

const utf8 = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)

function toTable(matrix: Table['rows'], noHeader: boolean, warnings: string[] = []): Table {
  const rows = matrix.filter((row) => row.cells.some((cell) => cell.trim()))
  if (noHeader) return { header: [], rows, warnings }
  const [first, ...rest] = rows
  if (!first) return { header: [], rows: [], warnings: [...warnings, 'No rows found.'] }
  const header = first.cells.map(cleanText)
  // Headings repeated on later PDF pages are not records.
  return { header, rows: rest.filter((row) => row.cells.map(cleanText).join('|') !== header.join('|')), warnings }
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const input = text.replace(/^\ufeff/, '')
  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]
    if (quoted) {
      if (char === '"' && input[i + 1] === '"') { field += '"'; i += 1 }
      else if (char === '"') quoted = false
      else field += char
    } else if (char === '"' && field === '') quoted = true
    else if (char === ',') { row.push(field); field = '' }
    else if (char === '\n' || char === '\r') {
      if (char === '\r' && input[i + 1] === '\n') i += 1
      row.push(field); rows.push(row); row = []; field = ''
    } else field += char
  }
  if (quoted) throw new Error('CSV ends inside a quoted field.')
  if (field || row.length) { row.push(field); rows.push(row) }
  return rows
}

export function parseHtmlTable(html: string, tableIndex = 0): string[][] {
  const table = parseHtml(html).querySelectorAll('table')[tableIndex]
  if (!table) throw new Error(`HTML document has no table at index ${tableIndex}.`)
  const grid: string[][] = []
  table.querySelectorAll('tr').forEach((tr, rowIndex) => {
    grid[rowIndex] ??= []
    let column = 0
    for (const cell of tr.querySelectorAll('td, th')) {
      while (grid[rowIndex][column] !== undefined) column += 1
      const colspan = Number(cell.getAttribute('colspan') ?? 1) || 1
      const rowspan = Number(cell.getAttribute('rowspan') ?? 1) || 1
      const text = cleanText(cell.text)
      for (let r = 0; r < Math.min(rowspan, 500); r += 1) {
        grid[rowIndex + r] ??= []
        for (let c = 0; c < Math.min(colspan, 50); c += 1) grid[rowIndex + r][column + c] = text
      }
      column += colspan
    }
  })
  return grid.map((row) => Array.from(row, (cell) => cell ?? ''))
}

const LEGACY_FONT = /SutonnyMJ/i
const SERIAL = /^[0-9০-৯]+\s*[.।]?$/u

interface Item { text: string; x: number; y: number; width: number; legacy: boolean }

/**
 * PDF producers sometimes emit one text run across a cell border. Split it at the space nearest
 * the border (position estimated from the character count). Returns one item when it fits.
 */
export function splitAtBorders<T extends { text: string; x: number; width: number }>(item: T, borders: number[]): T[] {
  const border = borders.find((value) => value - item.x > 6 && item.x + item.width - value > 12)
  if (border === undefined) return [item]
  const target = ((border - item.x) / item.width) * item.text.length
  const spaces = [...item.text.matchAll(/ /g)].map((match) => match.index)
  if (!spaces.length) return [item]
  const at = spaces.reduce((best, space) => Math.abs(space - target) < Math.abs(best - target) ? space : best)
  const left = { ...item, text: item.text.slice(0, at), width: border - item.x }
  const right = { ...item, text: item.text.slice(at + 1), x: border, width: item.x + item.width - border }
  return [left, ...splitAtBorders(right, borders)]
}

/** One line of one cell. Adjacent legacy-font runs are joined before conversion. */
function cellText(items: Item[]) {
  const runs: { text: string; legacy: boolean }[] = []
  for (const item of items) {
    const last = runs.at(-1)
    if (last && last.legacy === item.legacy) last.text += `${/\s$/.test(last.text) ? '' : ' '}${item.text}`
    else runs.push({ text: item.text, legacy: item.legacy })
  }
  const unknown: string[] = []
  const text = runs.map((run) => {
    if (!run.legacy) return run.text
    const converted = bijoyToUnicode(run.text)
    unknown.push(...converted.unknown)
    return converted.text
  }).join(' ').trim()
  return { text, raw: runs.map((run) => run.text).join(' ').trim(), legacy: runs.some((run) => run.legacy), unknown }
}

async function parsePdf(bytes: Uint8Array, mapping: Mapping) {
  const { getDocument, Util } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  // fontExtraProperties exposes font names, which identify legacy-encoded text.
  const document = await getDocument({ data: new Uint8Array(bytes), verbosity: 0, fontExtraProperties: true }).promise
  const boundaries = mapping.pdfColumnBoundaries ?? []
  const [minX, maxX] = mapping.pdfXRange ?? [-Infinity, Infinity]
  const start = mapping.pdfRowStartColumn
  const matrix: Table['rows'] = []
  const warnings: string[] = []
  let tableStarted = false
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    await page.getOperatorList() // loads fonts, so that their names are known
    const viewport = page.getViewport({ scale: 1 }) // accounts for rotated pages
    let items: Item[] = (await page.getTextContent()).items.flatMap((item) => {
      if (!('str' in item) || !item.str.trim()) return []
      const [, , , , x, y] = Util.transform(viewport.transform, item.transform) as number[]
      const font = page.commonObjs.has(item.fontName) ? (page.commonObjs.get(item.fontName) as { name?: string }).name ?? '' : ''
      if (x < minX || x > maxX) return []
      const whole = { text: item.str, x, y, width: item.width, legacy: LEGACY_FONT.test(font) }
      const parts = splitAtBorders(whole, boundaries)
      if (parts.length > 1) warnings.push(`Page ${pageNumber}: a text run crossing a cell border was split; check "${parts.map((part) => part.legacy ? bijoyToUnicode(part.text).text : part.text).join(' | ')}".`)
      return parts
    })
    if (!items.length) { warnings.push(`Page ${pageNumber} has no text layer; it needs OCR.`); continue }
    items = items.sort((a, b) => a.y - b.y || a.x - b.x)
    const lines: Item[][] = []
    for (const item of items) {
      const line = lines.at(-1)
      if (line && Math.abs(line[0].y - item.y) <= 3) line.push(item)
      else lines.push([item])
    }
    let parsed = lines.map((line, index) => {
      const columns: Item[][] = Array.from({ length: boundaries.length + 1 }, () => [])
      for (const item of line.sort((a, b) => a.x - b.x)) columns[boundaries.filter((boundary) => item.x >= boundary).length].push(item)
      return { index, y: line[0].y, columns: columns.map(cellText) }
    })
    // A "(1) (2) …" line closes the table heading; drop it and everything above it.
    const numbering = parsed.findIndex((line) => /^\([1১]\)$/u.test(line.columns[0]?.text ?? ''))
    if (start !== undefined && numbering >= 0) { parsed = parsed.slice(numbering + 1); tableStarted = true }
    // Numbered preamble paragraphs before the table are not rows.
    if (mapping.pdfTableAfterNumbering && !tableStarted) continue
    const problem = textExtractionProblem(parsed.flatMap((line) => line.columns.map((cell) => cell.text)).join(' '))
    if (problem) { warnings.push(`Page ${pageNumber} skipped: ${problem}`); continue }

    let previousY: number | null = null
    for (const line of parsed) {
      const cells = line.columns.map((cell) => cell.text)
      const raw = line.columns.some((cell) => cell.legacy) ? line.columns.map((cell) => cell.raw) : undefined
      const problems = [...new Set(line.columns.flatMap((cell) => cell.unknown))]
      const row = { cells, raw, problems, page: String(pageNumber), locator: `page ${pageNumber} line ${line.index + 1}` }
      if (start === undefined) { matrix.push(row); continue }
      if (SERIAL.test(cells[start].trim())) matrix.push(row)
      else {
        const current = matrix.at(-1)
        const tooFar = previousY !== null && line.y - previousY > (mapping.pdfMaxLineGap ?? Infinity)
        if (!current || tooFar) { previousY = Infinity * -1; continue }
        const join = (a: string, b: string) => [a, b].filter(Boolean).join('\n')
        current.cells = current.cells.map((cell, i) => join(cell, cells[i]))
        if (raw) current.raw = (current.raw ?? []).map((cell, i) => join(cell, raw[i]))
        current.problems = [...new Set([...(current.problems ?? []), ...problems])]
      }
      previousY = line.y
    }
  }
  return { matrix, warnings }
}

/** OCR of a single page image with a locally installed Tesseract (with the "ben" language data). */
async function ocrImage(path: string): Promise<string> {
  try {
    const { stdout } = await promisify(execFile)('tesseract', [path, 'stdout', '-l', 'ben+eng', '--psm', '6'], { maxBuffer: 20_000_000 })
    return stdout
  } catch (cause) {
    throw new Error('OCR failed. Install Tesseract with the Bengali ("ben") language data.', { cause })
  }
}

export async function parseDocument(bytes: Uint8Array, mapping: Mapping, path: string): Promise<Table> {
  const noHeader = mapping.noHeader ?? false
  const numbered = (rows: string[][], unit = 'row') => rows.map((cells, index) => ({ cells, page: null, locator: `${unit} ${index + 1}` }))
  switch (mapping.format) {
    case 'csv':
      return toTable(numbered(parseCsv(utf8(bytes))), noHeader)
    case 'html':
      return toTable(numbered(parseHtmlTable(utf8(bytes), mapping.tableIndex)), noHeader)
    case 'xlsx': {
      const { readSheet } = await import('read-excel-file/node')
      const rows = await readSheet(Buffer.from(bytes), mapping.sheet ?? 1)
      return toTable(numbered(rows.map((row) => row.map((cell) => cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell ?? '')))), noHeader)
    }
    case 'pdf': {
      const { matrix, warnings } = await parsePdf(bytes, mapping)
      return toTable(matrix, noHeader, warnings)
    }
    case 'ocr': {
      const rows = (await ocrImage(path)).split('\n').map((line) => line.split(/\s{2,}|\|/))
      return toTable(numbered(rows, 'line'), noHeader, ['OCR output: check every value against the page image.'])
    }
  }
}
