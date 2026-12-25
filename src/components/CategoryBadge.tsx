import type { RecordCategory } from '../types/archive'
import { getCategoryLabels } from '../lib/categories'

function CategoryBadge({ category }: { category: RecordCategory }) {
  const labels = getCategoryLabels(category)
  if (!labels) return null

  return (
    <span className="category-badge">
      <span>{labels.en}</span>
      <span lang="bn">{labels.bn}</span>
    </span>
  )
}

export default CategoryBadge
