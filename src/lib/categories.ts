import type { RecordCategory } from '../types/archive'

export const recordCategories: {
  value: RecordCategory
  en: string
  bn: string
}[] = [
  { value: 'shaheed_muktijoddha', en: 'Shaheed Muktijoddha', bn: 'শহীদ মুক্তিযোদ্ধা' },
  { value: 'shaheed_buddhijibi', en: 'Shaheed Buddhijibi', bn: 'শহীদ বুদ্ধিজীবী' },
  { value: 'civilian_genocide_victim', en: 'Genocide Victim', bn: 'গণহত্যার শিকার' },
]

export function getCategoryLabels(category: RecordCategory) {
  return recordCategories.find((item) => item.value === category)
}
