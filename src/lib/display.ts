import type { MartyrRecord } from '../types/archive'

/** Some sources give a name in only one script. */
export const displayName = (record: MartyrRecord) => record.nameEn || record.nameBn

export const placeText = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(', ') || 'Location not recorded'
