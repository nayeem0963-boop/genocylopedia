// Downloaded documents are data only: nothing found in them is evaluated or executed.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { parse as parseHtml } from 'node-html-parser'
import type { Mapping, Table } from '../lib/types.ts'
import { cleanText, textExtractionProblem } from '../normalizers/bengali.ts'

const utf8 = (bytes: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)

function toTable(matrix: { cells: string[]; page: string | null; locator: string }[], noHeader: boolean, warnings: string[] = []): Table {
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

async function parsePdf(bytes: Uint8Array, boundaries: number[]) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const document = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise
  const matrix: { cells: string[]; page: string; locator: string }[] = []
  const warnings: string[] = []
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber)
    const items = (await page.getTextContent()).items.flatMap((item) => 'str' in item && item.str.trim()
      ? [{ text: item.str, x: item.transform[4] as number, y: item.transform[5] as number }] : [])
    if (!items.length) { warnings.push(`Page ${pageNumber} has no text layer; it needs OCR.`); continue }
    const problem = textExtractionProblem(items.map((item) => item.text).join(' '))
    if (problem) { warnings.push(`Page ${pageNumber} skipped: ${problem}`); continue }
    items.sort((a, b) => b.y - a.y || a.x - b.x)
    const lines: (typeof items)[] = []
    for (const item of items) {
      const line = lines.at(-1)
      if (line && Math.abs(line[0].y - item.y) <= 3) line.push(item)
      else lines.push([item])
    }
    lines.forEach((line, index) => {
      const cells: string[] = Array.from({ length: boundaries.length + 1 }, () => '')
      for (const item of line.sort((a, b) => a.x - b.x)) {
        const column = boundaries.filter((boundary) => item.x >= boundary).length
        cells[column] = `${cells[column]} ${item.text}`.trim()
      }
      matrix.push({ cells, page: String(pageNumber), locator: `page ${pageNumber} line ${index + 1}` })
    })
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
      const { matrix, warnings } = await parsePdf(bytes, mapping.pdfColumnBoundaries ?? [])
      return toTable(matrix, noHeader, warnings)
    }
    case 'ocr': {
      const rows = (await ocrImage(path)).split('\n').map((line) => line.split(/\s{2,}|\|/))
      return toTable(numbered(rows, 'line'), noHeader, ['OCR output: check every value against the page image.'])
    }
  }
}
