import { recordCategories } from '../lib/categories'
import type { VictimCategory } from '../types/archive'

function CategoryBadges({ categories }: { categories?: VictimCategory[] }) {
  return <>{recordCategories.filter((item) => categories?.includes(item.value)).map((item) => <span className="category-badge" key={item.value}><span>{item.en}</span><span lang="bn">{item.bn}</span></span>)}</>
}

export default CategoryBadges
