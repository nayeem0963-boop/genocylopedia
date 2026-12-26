// Prepares input for public.import_historical_batch(). Never connects to a database.
import { citation } from '../exporters/index.ts'
import type { HistoricalRecord } from '../lib/types.ts'
import type { Issue } from '../validators/index.ts'

export function buildImportPayload(records: HistoricalRecord[], issues: Issue[], held: Set<string>, batchId: string, label: string) {
  const invalid = new Set(issues.filter((issue) => issue.level === 'error').map((issue) => issue.sourceRecordId))
  const accepted = records.filter((record) => !invalid.has(record.sourceRecordId) && !held.has(record.sourceRecordId))
  return {
    rejected: records.filter((record) => invalid.has(record.sourceRecordId)).length,
    held: records.filter((record) => !invalid.has(record.sourceRecordId) && held.has(record.sourceRecordId)).length,
    payload: {
      batch_id: batchId,
      label,
      records: accepted.map((record) => ({
        source_record_id: record.sourceRecordId,
        name_en: record.nameEn,
        name_bn: record.nameBn,
        father_name: record.fatherName,
        mother_name: record.motherName,
        location_district: record.district,
        location_upazila: record.upazila,
        location_village: record.village,
        birth_date: record.birthDate,
        death_date: record.deathDate,
        incident_date: record.incidentDate,
        incident_description: record.circumstances,
        victim_categories: record.categories,
        evidence: record.evidence.map((item) => ({
          title: item.title,
          source_organization: item.publisher,
          source_type: item.sourceType,
          citation_text: citation(item),
          url: item.url,
          source_registry_id: item.sourceId,
          page_number: item.page,
          gazette_reference: item.gazetteReference,
          extraction_method: item.extractionMethod,
          accessed_on: item.accessedOn,
          original_fields: item.original ?? record.original,
        })),
      })),
    },
  }
}

export function toSql(payload: object, importerProfileId: string, dryRun: boolean): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(importerProfileId)) {
    throw new Error('The importer profile ID must be a UUID.')
  }
  const json = JSON.stringify(payload)
  // Dollar quoting with a tag that the data cannot contain, so source text cannot escape into SQL.
  let tag = 'payload'
  for (let i = 0; json.includes(`$${tag}`); i += 1) tag = `payload_${i}`
  return `-- ${dryRun ? 'DRY RUN: nothing is kept.' : 'WRITES records as PENDING (not publicly visible).'}
select public.import_historical_batch($${tag}$${json}$${tag}$::jsonb, '${importerProfileId}'::uuid, ${dryRun});
`
}
