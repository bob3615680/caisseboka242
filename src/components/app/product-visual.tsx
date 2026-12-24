import { Apple, CupSoda, Package, ShoppingBasket, Sparkles } from 'lucide-react'

import { CATEGORIES } from '@/lib/fixtures'
import type { CategoryId, Product } from '@/lib/types'
import { cn } from '@/lib/utils'

const ICONS: Record<CategoryId, typeof Package> = {
  epicerie: ShoppingBasket,
  boissons: CupSoda,
  frais: Apple,
  hygiene: Sparkles,
  divers: Package,
}

/** Visuel du produit : couleur de catégorie, icône et initiales (en attendant les photos). */
export function ProductVisual({
  product,
  className,
}: {
  product: Pick<Product, 'name' | 'category'>
  className?: string
}) {
  const Icon = ICONS[product.category]
  const tone = CATEGORIES.find((c) => c.id === product.category)?.tone
  const initials = product.name
    .split(/\s+/)
    .filter((w) => /^[A-Za-zÀ-ÿŒœ]/.test(w) && w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex items-center justify-center overflow-hidden rounded-lg',
        tone,
        className,
      )}
    >
      <Icon className="absolute -right-2 -bottom-2 size-14 text-navy/10" strokeWidth={1.5} />
      <span className="font-display text-xl font-extrabold text-navy/80">{initials}</span>
    </div>
  )
}
