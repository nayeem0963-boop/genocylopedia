import { VICTIM_CATEGORIES, type HistoricalRecord, type SourceEntry } from '../lib/types.ts'

export interface Issue { sourceRecordId: string; level: 'error' | 'warning'; message: string }

export function validateRegistry(sources: SourceEntry[]): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  for (const source of sources) {
    const id = source.id || '(missing id)'
    if (!source.id || seen.has(source.id)) problems.push(`${id}: id is missing or repeated`)
    seen.add(source.id)
    for (const field of ['publisher', 'title', 'geographicCoverage', 'format', 'reliability', 'extractionFeasibility'] as const) {
      if (!source[field]?.trim()) problems.push(`${id}: ${field} is empty`)
    }
    if (!source.reuse?.conditions?.trim()) problems.push(`${id}: reuse conditions are empty`)
    if (source.url && !source.url.startsWith('https://')) problems.push(`${id}: url must be https`)
    if (source.accessStatus === 'accessed' && !source.accessDate) problems.push(`${id}: accessed sources need an accessDate`)
    if (source.actualRecordCount !== null && source.accessStatus !== 'accessed') problems.push(`${id}: an actual count requires access`)
    if (source.reportedRecordCount !== null && !source.reportedCountBasis) problems.push(`${id}: a reported count needs its basis`)
  }
  return problems
}

export function validateRecords(records: HistoricalRecord[], sources: SourceEntry[]): Issue[] {
  const registry = new Map(sources.map((source) => [source.id, source]))
  const seen = new Set<string>()
  const issues: Issue[] = []
  for (const record of records) {
    const add = (level: Issue['level'], message: string) => issues.push({ sourceRecordId: record.sourceRecordId, level, message })
    if (seen.has(record.sourceRecordId)) add('error', 'Source record ID is repeated.')
    seen.add(record.sourceRecordId)
    if (!record.nameBn && !record.nameEn) add('error', 'No name in either script.')
    if (/\[(sample|নমুনা)/i.test(`${record.nameEn ?? ''}${record.nameBn ?? ''}`)) add('error', 'Demo placeholder in historical data.')
    if (record.extractionProblems?.length) add('error', 'Text could not be fully converted from its source encoding.')
    if (!record.evidence.length) add('error', 'No historical source.')
    for (const evidence of record.evidence) {
      const source = registry.get(evidence.sourceId)
      if (!source) add('error', `Unknown source "${evidence.sourceId}".`)
      else if (source.reuse.status === 'prohibited' || source.reuse.status === 'permission_required') add('error', `Source ${source.id} may not be reused (${source.reuse.status}).`)
      else if (source.reuse.status === 'unverified') add('warning', `Reuse terms of ${source.id} are unverified.`)
      if (!evidence.locator || !/^[0-9a-f]{64}$/.test(evidence.documentSha256)) add('error', 'Evidence cannot be traced to a place in a document.')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(evidence.accessedOn)) add('error', 'Evidence has no access date.')
    }
    if (!record.categories.length || record.categories.some((category) => !VICTIM_CATEGORIES.includes(category))) add('error', 'Invalid category.')
    if (record.categories.some((category) => category !== 'UNCERTAIN') && !record.categoryBasis) add('error', 'Category has no stated basis.')
    if (record.birthDate && record.deathDate && record.birthDate > record.deathDate) add('warning', 'Birth date is after death date.')
    if (record.deathDate && record.deathDate < '1971-03-01') add('warning', 'Death date is before the 1971 war.')
    if (!record.district) add('warning', 'District not given by the source.')
  }
  return issues
}
