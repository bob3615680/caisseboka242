import { Banknote, Check, CreditCard, Layers, Smartphone } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MOBILE_MONEY_OPERATORS, SHOP } from '@/lib/fixtures'
import { formatMoney } from '@/lib/format'
import type { Payment } from '@/lib/types'
import { cn } from '@/lib/utils'

const money = (n: number) => formatMoney(n, SHOP.currency)

type Mode = 'especes' | 'mobile_money' | 'carte' | 'mixte'

const MODES: { id: Mode; label: string; icon: typeof Banknote }[] = [
  { id: 'especes', label: 'Espèces', icon: Banknote },
  { id: 'mobile_money', label: 'Mobile Money', icon: Smartphone },
  { id: 'carte', label: 'Carte', icon: CreditCard },
  { id: 'mixte', label: 'Mixte', icon: Layers },
]

/** Montants rapides : billets ronds supérieurs au total. */
function quickAmounts(total: number) {
  const steps = [500, 1000, 2000, 5000, 10000]
  const set = new Set<number>([total])
  for (const s of steps) {
    const v = Math.ceil(total / s) * s
    if (v > total) set.add(v)
  }
  return [...set].sort((a, b) => a - b).slice(0, 4)
}

const toNumber = (v: string) => {
  const n = Number(v.replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

function OperatorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Opérateur Mobile Money">
      {MOBILE_MONEY_OPERATORS.map((op) => (
        <button
          key={op}
          type="button"
          role="radio"
          aria-checked={value === op}
          onClick={() => onChange(op)}
          className={cn(
            'rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors motion-reduce:transition-none',
            value === op
              ? 'border-orange bg-orange text-white'
              : 'bg-card hover:border-orange/60',
          )}
        >
          {op}
        </button>
      ))}
    </div>
  )
}

export function PaymentDialog({
  open,
  onOpenChange,
  total,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  total: number
  onConfirm: (payments: Payment[], change: number) => void
}) {
  // Le formulaire est monté à chaque ouverture : il repart toujours de zéro.
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-navy">Encaisser</DialogTitle>
          <DialogDescription>Choisissez le moyen de paiement du client.</DialogDescription>
        </DialogHeader>
        <PaymentForm total={total} onConfirm={onConfirm} />
      </DialogContent>
    </Dialog>
  )
}

function PaymentForm({
  total,
  onConfirm,
}: {
  total: number
  onConfirm: (payments: Payment[], change: number) => void
}) {
  const [mode, setMode] = useState<Mode>('especes')
  const [received, setReceived] = useState(String(total))
  const [operator, setOperator] = useState(MOBILE_MONEY_OPERATORS[0])
  const [reference, setReference] = useState('')
  const [mixCash, setMixCash] = useState('')
  const [mixMomo, setMixMomo] = useState('')
  const [mixCard, setMixCard] = useState('')

  let payments: Payment[] = []
  let change = 0
  let error: string | null = null

  if (mode === 'especes') {
    const r = toNumber(received)
    change = Math.max(0, r - total)
    payments = [{ method: 'especes', amount: r }]
    if (r < total) error = `Il manque ${money(total - r)}`
  } else if (mode === 'mobile_money') {
    payments = [{ method: 'mobile_money', amount: total, detail: operator }]
  } else if (mode === 'carte') {
    payments = [{ method: 'carte', amount: total, detail: reference.trim() || undefined }]
  } else {
    const cash = toNumber(mixCash)
    const momo = toNumber(mixMomo)
    const card = toNumber(mixCard)
    const sum = cash + momo + card
    payments = [
      cash ? { method: 'especes' as const, amount: cash } : null,
      momo ? { method: 'mobile_money' as const, amount: momo, detail: operator } : null,
      card ? { method: 'carte' as const, amount: card } : null,
    ].filter((p): p is Payment => p !== null)
    change = Math.max(0, sum - total)
    if (sum < total) error = `Reste à payer : ${money(total - sum)}`
    else if (change > cash)
      error = 'Seule la part en espèces peut donner lieu à de la monnaie.'
    else if (payments.length < 2) error = 'Un paiement mixte combine au moins deux moyens.'
  }

  const mixRemaining = Math.max(
    0,
    total - toNumber(mixCash) - toNumber(mixMomo) - toNumber(mixCard),
  )

  return (
    <>
        <div className="grain relative overflow-hidden rounded-xl bg-navy px-5 py-4 text-white">
          <p className="text-xs text-white/60">Total à payer</p>
          <p className="font-display text-3xl font-extrabold tabular">{money(total)}</p>
        </div>

        <div className="grid grid-cols-4 gap-2" role="tablist" aria-label="Moyen de paiement">
          {MODES.map((m) => {
            const Icon = m.icon
            const active = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m.id)}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border px-1 py-3 text-[11px] font-semibold transition-colors sm:text-xs motion-reduce:transition-none',
                  active ? 'border-orange bg-orange/10 text-navy' : 'hover:bg-muted',
                )}
              >
                <Icon className={cn('size-5', active ? 'text-orange' : 'text-muted-foreground')} />
                {m.label}
              </button>
            )
          })}
        </div>

        {mode === 'especes' && (
          <div className="space-y-3">
            <Label htmlFor="received">Montant reçu</Label>
            <Input
              id="received"
              inputMode="numeric"
              value={received}
              onChange={(e) => setReceived(e.target.value)}
              className="h-12 text-lg font-semibold tabular"
              autoFocus
            />
            <div className="flex flex-wrap gap-2">
              {quickAmounts(total).map((a) => (
                <Button key={a} type="button" variant="outline" size="sm" onClick={() => setReceived(String(a))}>
                  {a === total ? 'Montant exact' : money(a)}
                </Button>
              ))}
            </div>
            <div className="flex items-center justify-between rounded-lg bg-success/10 px-4 py-3">
              <span className="text-sm font-medium">Monnaie à rendre</span>
              <span className="font-display text-xl font-extrabold text-success tabular">{money(change)}</span>
            </div>
          </div>
        )}

        {mode === 'mobile_money' && (
          <div className="space-y-3">
            <Label>Opérateur</Label>
            <OperatorPicker value={operator} onChange={setOperator} />
            <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
              Vérifiez la réception de <strong className="text-foreground">{money(total)}</strong> sur votre
              téléphone {operator} avant de valider.
            </p>
          </div>
        )}

        {mode === 'carte' && (
          <div className="space-y-3">
            <Label htmlFor="card-ref">Référence du terminal (facultatif)</Label>
            <Input
              id="card-ref"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder="N° d'autorisation"
            />
          </div>
        )}

        {mode === 'mixte' && (
          <div className="space-y-3">
            {[
              { id: 'mix-cash', label: 'Espèces', value: mixCash, set: setMixCash, icon: Banknote },
              { id: 'mix-momo', label: `Mobile Money (${operator})`, value: mixMomo, set: setMixMomo, icon: Smartphone },
              { id: 'mix-card', label: 'Carte', value: mixCard, set: setMixCard, icon: CreditCard },
            ].map((f) => (
              <div key={f.id} className="flex items-center gap-3">
                <f.icon className="size-4 shrink-0 text-muted-foreground" />
                <Label htmlFor={f.id} className="w-40 shrink-0 text-xs sm:text-sm">
                  {f.label}
                </Label>
                <Input
                  id={f.id}
                  inputMode="numeric"
                  value={f.value}
                  onChange={(e) => f.set(e.target.value)}
                  placeholder="0"
                  className="tabular"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="shrink-0 text-xs"
                  disabled={mixRemaining === 0}
                  onClick={() => f.set(String(toNumber(f.value) + mixRemaining))}
                >
                  Reste
                </Button>
              </div>
            ))}
            <OperatorPicker value={operator} onChange={setOperator} />
            {change > 0 && !error && (
              <p className="text-sm">
                Monnaie à rendre : <strong className="text-success">{money(change)}</strong>
              </p>
            )}
          </div>
        )}

        {error && <p className="text-sm font-medium text-destructive">{error}</p>}

        <Button
          className="h-12 bg-orange text-base text-white hover:bg-orange/90"
          disabled={error !== null || total <= 0}
          onClick={() => onConfirm(payments, change)}
        >
          <Check /> Valider le paiement
        </Button>
    </>
  )
}
