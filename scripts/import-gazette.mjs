#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const repositoryRoot = path.resolve(scriptDirectory, '..')
const allowedColumns = new Set([
  'nameEn',
  'nameBn',
  'district',
  'upazila',
  'village',
  'incidentDate',
  'incidentDescription',
  'category',
  'affiliation',
  'serialNumber',
  'memoNumber',
  'publicationDate',
  'volume',
  'sourceAgency',
  'sourceUrl',
  'sourceTitle',
])
const categories = new Set(['shaheed_muktijoddha', 'shaheed_buddhijibi', 'civilian_genocide_victim'])
const affiliations = new Set(['civilian', 'armed_forces', 'epr_bgb', 'police', 'ansar', 'intellectual'])

export function parseCsv(input) {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows = []
  let row = []
  let value = ''
  let quoted = false
  let closedQuote = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        value += '"'
        index += 1
      } else if (character === '"') {
        quoted = false
        closedQuote = true
      } else {
        value += character
      }
    } else if (closedQuote && ![',', '\n', '\r'].includes(character)) {
      throw new Error('CSV has unexpected text after a quoted field.')
    } else if (character === '"' && value.length === 0) {
      quoted = true
    } else if (character === '"') {
      throw new Error('CSV contains a quote inside an unquoted field.')
    } else if (character === ',') {
      row.push(value)
      value = ''
      closedQuote = false
    } else if (character === '\n' || character === '\r') {
      row.push(value)
      if (row.some((cell) => cell !== '') || rows.length === 0) rows.push(row)
      row = []
      value = ''
      closedQuote = false
      if (character === '\r' && text[index + 1] === '\n') index += 1
    } else {
      value += character
    }
  }
  if (quoted) throw new Error('CSV contains an unterminated quoted field.')
  if (value !== '' || row.length > 0) {
    row.push(value)
    rows.push(row)
  }
  if (!rows.length) throw new Error('CSV is empty.')

  const [headers, ...dataRows] = rows
  if (headers.some((header) => !header) || new Set(headers).size !== headers.length) {
    throw new Error('CSV headers must be non-empty and unique.')
  }
  validateHeaders(headers)
  return dataRows.map((cells, index) => {
    if (cells.length !== headers.length) {
      throw new Error(`CSV row ${index + 2} has ${cells.length} cells; expected ${headers.length}.`)
    }
    return Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex]]))
  })
}

function validateHeaders(headers) {
  const unknown = headers.filter((header) => !allowedColumns.has(header))
  if (unknown.length) throw new Error(`Unknown import column(s): ${unknown.join(', ')}.`)
  for (const requiredHeader of ['nameEn', 'nameBn', 'district', 'upazila']) {
    if (!headers.includes(requiredHeader)) {
      throw new Error(`Missing required CSV header: ${requiredHeader}.`)
    }
  }
}

function validateRowShape(row, rowNumber) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) {
    throw new Error(`JSON row ${rowNumber} must be an object.`)
  }
  const unknown = Object.keys(row).filter((key) => !allowedColumns.has(key))
  if (unknown.length) throw new Error(`JSON row ${rowNumber} has unknown field(s): ${unknown.join(', ')}.`)
  for (const [key, value] of Object.entries(row)) {
    if (value !== null && typeof value !== 'string') {
      throw new Error(`JSON row ${rowNumber} field "${key}" must be a string or null.`)
    }
  }
  return row
}

function normalizedName(value) {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase()
}

function isSameRecord(candidate, existing) {
  const candidateEn = normalizedName(candidate.nameEn)
  const candidateBn = normalizedName(candidate.nameBn)
  const existingEn = normalizedName(existing.nameEn ?? '')
  const existingBn = normalizedName(existing.nameBn ?? '')
  const matchesEn = candidateEn && candidateEn === existingEn
  const matchesBn = candidateBn && candidateBn === existingBn
  if (matchesEn && matchesBn) return true

  const sameLocation = normalizedName(candidate.district) === normalizedName(existing.district ?? '')
    && normalizedName(candidate.upazila) === normalizedName(existing.upazila ?? '')
    && candidate.district.trim() !== ''
    && candidate.upazila.trim() !== ''
  return sameLocation && (matchesEn || matchesBn)
}

function isIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value
}

function validateGazetteMetadata(row, rowNumber) {
  if (row.category && !categories.has(row.category)) {
    throw new Error(`Import row ${rowNumber} has unsupported category "${row.category}".`)
  }
  if (row.affiliation && !affiliations.has(row.affiliation)) {
    throw new Error(`Import row ${rowNumber} has unsupported affiliation "${row.affiliation}".`)
  }
  for (const field of ['incidentDate', 'publicationDate']) {
    if (row[field] && !isIsoDate(row[field])) {
      throw new Error(`Import row ${rowNumber} field "${field}" must use YYYY-MM-DD or be blank.`)
    }
  }
  if (row.sourceUrl) {
    let url
    try {
      url = new URL(row.sourceUrl)
    } catch {
      throw new Error(`Import row ${rowNumber} has an invalid sourceUrl.`)
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error(`Import row ${rowNumber} sourceUrl must use HTTP or HTTPS.`)
    }
  }
}

function makeRecord(row, id, createdAt) {
  const missing = [
    !row.nameEn.trim() && 'nameEn',
    !row.nameBn.trim() && 'nameBn',
    !row.district.trim() && 'district',
    !row.upazila.trim() && 'upazila',
    !row.incidentDate && 'incidentDate',
    !row.incidentDescription.trim() && 'incidentDescription',
    !row.sourceUrl && 'sourceUrl',
  ].filter(Boolean)
  const serialCitation = row.serialNumber ? `Serial number: ${row.serialNumber}` : ''
  const memoCitation = row.memoNumber ? `Memo number: ${row.memoNumber}` : ''
  const citationText = [
    serialCitation,
    memoCitation,
    missing.length ? `NEEDS_URL_CHECK: missing ${missing.join(', ')}` : '',
  ].filter(Boolean).join('; ')
  const gazetteRef = Object.fromEntries([
    ['memoNumber', row.memoNumber],
    ['publicationDate', row.publicationDate],
    ['volume', row.volume],
    ['sourceAgency', row.sourceAgency],
    ['url', row.sourceUrl],
  ].filter(([, value]) => value))

  return {
    id,
    eventId: 'bangladesh-1971',
    nameEn: row.nameEn,
    nameBn: row.nameBn,
    district: row.district,
    upazila: row.upazila,
    ...(row.village ? { village: row.village } : {}),
    ...(row.incidentDate ? { incidentDate: row.incidentDate } : {}),
    incidentDescription: row.incidentDescription,
    ...(row.category ? { category: row.category } : {}),
    ...(row.affiliation ? { affiliation: row.affiliation } : {}),
    ...(Object.keys(gazetteRef).length ? { gazetteRef } : {}),
    verificationStatus: 'PENDING',
    evidenceSources: [{
      id: `${id}-gazette-source`,
      martyrId: id,
      title: row.sourceTitle || 'Official Gazette entry',
      sourceOrganization: row.sourceAgency,
      sourceType: 'GOVERNMENT',
      citationText,
      ...(row.sourceUrl ? { url: row.sourceUrl } : {}),
    }],
    auditLogs: [{
      id: `${id}-gazette-import`,
      martyrId: id,
      action: 'Gazette import prepared',
      actorLabel: 'Import validator',
      detail: missing.length
        ? `NEEDS_URL_CHECK: missing ${missing.join(', ')}. No details were inferred.`
        : 'Imported from a structured gazette export; independent review is still required.',
      createdAt,
    }],
    createdAt,
  }
}

function validateRecord(record) {
  if (!record.id.startsWith('record-') || record.eventId !== 'bangladesh-1971') {
    throw new Error(`Generated record ${record.id} has an invalid id or event.`)
  }
  if (record.verificationStatus !== 'PENDING' || !Array.isArray(record.evidenceSources) || !record.auditLogs.length) {
    throw new Error(`Generated record ${record.id} does not meet the archive record requirements.`)
  }
  if (record.category && !categories.has(record.category)) throw new Error(`Generated record ${record.id} has invalid category metadata.`)
  if (record.affiliation && !affiliations.has(record.affiliation)) throw new Error(`Generated record ${record.id} has invalid affiliation metadata.`)
}

export function importGazetteRows(rows, existingRecords, { createdAt = new Date().toISOString() } = {}) {
  const imported = []
  let skippedDuplicates = 0
  let flaggedForReview = 0
  const existing = [...existingRecords]
  const maxId = existing.reduce((highest, record) => {
    const match = /^record-(\d+)$/u.exec(record.id)
    return match ? Math.max(highest, Number(match[1])) : highest
  }, 0)
  let nextId = maxId + 1

  rows.forEach((rawRow, index) => {
    const rowNumber = index + 1
    const row = validateRowShape(rawRow, rowNumber)
    const normalized = Object.fromEntries([...allowedColumns].map((key) => [key, row[key] ?? '']))
    validateGazetteMetadata(normalized, rowNumber)

    if (existing.some((record) => isSameRecord(normalized, record))) {
      skippedDuplicates += 1
      return
    }

    const id = `record-${String(nextId).padStart(3, '0')}`
    nextId += 1
    const record = makeRecord(normalized, id, createdAt)
    validateRecord(record)
    imported.push(record)
    existing.push(record)
    if (record.auditLogs[0].detail.includes('NEEDS_URL_CHECK')) flaggedForReview += 1
  })
  return { records: imported, skippedDuplicates, flaggedForReview }
}

export async function loadExistingRecords() {
  const sourcePath = path.join(repositoryRoot, 'src/data/mockData.ts')
  const dataModule = await import(pathToFileURL(sourcePath).href)
  return dataModule.mockMartyrs
}

async function main(args) {
  const inputPath = args[0]
  const outputFlagIndex = args.indexOf('--output')
  const outputPath = outputFlagIndex >= 0 ? args[outputFlagIndex + 1] : ''
  if (!inputPath || (outputFlagIndex >= 0 && !outputPath)) {
    throw new Error('Usage: node scripts/import-gazette.mjs <input.csv|input.json> [--output <records.json>]')
  }
  const input = await readFile(inputPath, 'utf8')
  const extension = path.extname(inputPath).toLocaleLowerCase()
  let rows
  if (extension === '.csv') {
    rows = parseCsv(input)
  } else if (extension === '.json') {
    rows = JSON.parse(input)
    if (!Array.isArray(rows)) throw new Error('JSON input must be an array of row objects.')
  } else {
    throw new Error('Input must be a .csv or .json file.')
  }
  const existingRecords = await loadExistingRecords()
  const result = importGazetteRows(rows, existingRecords)
  if (outputPath) {
    const resolvedOutputPath = path.resolve(outputPath)
    await writeFile(resolvedOutputPath, `${JSON.stringify(result.records, null, 2)}\n`, { flag: 'wx' })
  } else {
    process.stdout.write(`${JSON.stringify(result.records, null, 2)}\n`)
  }
  process.stderr.write([
    'Gazette import validation complete.',
    `Added: ${result.records.length}`,
    `Skipped duplicates: ${result.skippedDuplicates}`,
    `Flagged for review (NEEDS_URL_CHECK): ${result.flaggedForReview}`,
    outputPath ? `Output: ${path.resolve(outputPath)}` : 'Output: stdout',
  ].join('\n') + '\n')
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`Gazette import failed: ${error.message}`)
    process.exitCode = 1
  })
}
