import { useState } from 'react'

import type { Bucket } from '@/lib/analytics'
import { formatCompact, formatMoney } from '@/lib/format'
import { cn } from '@/lib/utils'

/** Histogramme du chiffre d'affaires. La période en cours est mise en avant en orange. */
export function RevenueChart({ buckets }: { buckets: Bucket[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const max = Math.max(1, ...buckets.map((b) => b.revenue))
  // Graduation « ronde » pour l'axe.
  const step = 10 ** Math.floor(Math.log10(max))
  const top = Math.ceil(max / step) * step
  const ticks = [0, top / 2, top]
  const focus = hover ?? buckets.length - 1
  const f = buckets[focus]

  return (
    <div>
      <div className="mb-4 flex items-baseline justify-between gap-4" aria-live="polite">
        <div>
          <p className="text-xs font-medium text-muted-foreground first-letter:uppercase">{f?.detail}</p>
          <p className="font-display text-2xl font-extrabold text-navy tabular">
            {formatMoney(f?.revenue ?? 0)}
          </p>
        </div>
        <p className="text-right text-xs text-muted-foreground">
          <span className="font-semibold text-foreground tabular">{f?.orders ?? 0}</span> ventes
        </p>
      </div>

      <div className="relative h-56 pl-10" role="img" aria-label="Histogramme du chiffre d'affaires">
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute right-0 left-10 border-t border-border"
            style={{ bottom: `${(t / top) * 100}%` }}
          >
            <span className="absolute -top-2 -left-10 w-8 text-right text-[10px] text-muted-foreground tabular">
              {formatCompact(t)}
            </span>
          </div>
        ))}
        <div className="relative flex h-full items-end gap-[3px] sm:gap-1.5">
          {buckets.map((b, i) => (
            <button
              key={i}
              type="button"
              className="group relative flex h-full flex-1 items-end focus-visible:outline-none"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${b.detail} : ${formatMoney(b.revenue)}, ${b.orders} ventes`}
            >
              <span
                className={cn(
                  'w-full rounded-t-[4px] transition-opacity motion-reduce:transition-none',
                  b.current ? 'bg-orange' : 'bg-navy',
                  hover !== null && hover !== i ? 'opacity-35' : 'opacity-100',
                  'group-focus-visible:ring-2 group-focus-visible:ring-ring',
                )}
                style={{ height: `${Math.max(1.5, (b.revenue / top) * 100)}%` }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 flex gap-[3px] pl-10 sm:gap-1.5">
        {buckets.map((b, i) => (
          <span
            key={i}
            className={cn(
              'flex-1 truncate text-center text-[10px] text-muted-foreground',
              // Sur téléphone, une étiquette sur deux pour rester lisible.
              buckets.length > 8 && (buckets.length - 1 - i) % 2 === 1 && 'invisible sm:visible',
              b.current && 'font-semibold text-orange',
            )}
          >
            {b.label}
          </span>
        ))}
      </div>
    </div>
  )
}
