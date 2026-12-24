import { cn } from '@/lib/utils'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={cn('size-9', className)}>
      <rect width="64" height="64" rx="16" fill="var(--navy)" />
      <path d="M18 22h28l-3 20H21z" fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" />
      <path d="M25 22v-3a7 7 0 0 1 14 0v3" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      <circle cx="46" cy="46" r="8" fill="var(--orange)" />
    </svg>
  )
}

export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark />
      <span
        className={cn(
          'font-display text-lg font-extrabold tracking-tight',
          inverted ? 'text-white' : 'text-navy',
        )}
      >
        CAISSE<span className="text-orange">BOKA</span>242
      </span>
    </span>
  )
}
