import { MessageCircle, Printer, RotateCcw, ShoppingCart } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useOnline } from '@/hooks/use-online'
import { PAYMENT_LABELS } from '@/lib/analytics'
import { SHOP } from '@/lib/fixtures'
import { formatMoney } from '@/lib/format'
import { refundSale, useCaisse } from '@/lib/store'
import type { Sale } from '@/lib/types'
import { cn } from '@/lib/utils'

const money = (n: number) => formatMoney(n, SHOP.currency)

function paymentLabel(p: Sale['payments'][number]) {
  return p.detail ? `${PAYMENT_LABELS[p.method]} (${p.detail})` : PAYMENT_LABELS[p.method]
}

export function receiptText(sale: Sale) {
  const date = new Date(sale.createdAt).toLocaleString('fr-FR')
  const lines = sale.lines.map(
    (l) => `• ${l.quantity} × ${l.name} — ${money(l.quantity * l.unitPrice)}`,
  )
  return [
    `*${SHOP.name}*`,
    `Reçu ${sale.number} — ${date}`,
    '',
    ...lines,
    '',
    `Sous-total : ${money(sale.subtotal)}`,
    sale.discount ? `Remise : −${money(sale.discount)}` : null,
    sale.tax ? `${SHOP.taxLabel} ${sale.taxRate} % : ${money(sale.tax)}` : null,
    `*TOTAL : ${money(sale.total)}*`,
    `Payé par : ${sale.payments.map(paymentLabel).join(' + ')}`,
    sale.change ? `Monnaie rendue : ${money(sale.change)}` : null,
    sale.status === 'remboursee' ? '⚠️ Vente annulée et remboursée' : null,
    '',
    SHOP.receiptFooter,
    `${SHOP.phone} — via CAISSEBOKA242`,
  ]
    .filter((x) => x !== null)
    .join('\n')
}

/** Ticket thermique 80 mm. La classe .print-ticket est la seule zone imprimée. */
export function Ticket({ sale, className }: { sale: Sale; className?: string }) {
  const { customerHistory } = useCaisse()
  const customer = customerHistory.find((c) => c.id === sale.customerId)
  return (
    <div
      className={cn(
        'print-ticket mx-auto w-full max-w-[320px] bg-white px-5 py-5 font-mono text-[12px] leading-relaxed text-neutral-900 shadow-sm ring-1 ring-black/5',
        className,
      )}
    >
      <div className="text-center">
        <p className="text-sm font-bold uppercase">{SHOP.name}</p>
        <p>{SHOP.address}</p>
        <p>Tél. {SHOP.phone}</p>
      </div>
      <div className="my-3 border-t border-dashed border-neutral-400" />
      <div className="flex justify-between">
        <span>Reçu {sale.number}</span>
        <span>{new Date(sale.createdAt).toLocaleDateString('fr-FR')}</span>
      </div>
      <div className="flex justify-between">
        <span>Caisse principale</span>
        <span>{new Date(sale.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span>
      </div>
      {customer && <p>Client : {customer.name}</p>}
      <div className="my-3 border-t border-dashed border-neutral-400" />
      <ul className="space-y-1.5">
        {sale.lines.map((l) => (
          <li key={l.productId}>
            <p className="font-semibold">{l.name}</p>
            <div className="flex justify-between">
              <span>
                {l.quantity} × {money(l.unitPrice)}
              </span>
              <span>{money(l.quantity * l.unitPrice)}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="my-3 border-t border-dashed border-neutral-400" />
      <div className="space-y-0.5">
        <Row label="Sous-total" value={money(sale.subtotal)} />
        {sale.discount > 0 && (
          <Row label={sale.discountLabel ?? 'Remise'} value={`−${money(sale.discount)}`} />
        )}
        {sale.tax > 0 && (
          <Row label={`${SHOP.taxLabel} ${sale.taxRate} %`} value={money(sale.tax)} />
        )}
        <div className="flex justify-between pt-1 text-sm font-bold">
          <span>TOTAL</span>
          <span>{money(sale.total)}</span>
        </div>
      </div>
      <div className="my-3 border-t border-dashed border-neutral-400" />
      <div className="space-y-0.5">
        {sale.payments.map((p, i) => (
          <Row key={i} label={paymentLabel(p)} value={money(p.amount)} />
        ))}
        {sale.change > 0 && <Row label="Monnaie rendue" value={money(sale.change)} />}
      </div>
      {sale.status === 'remboursee' && (
        <p className="mt-3 border border-neutral-900 py-1 text-center font-bold uppercase">
          Vente annulée — remboursée
        </p>
      )}
      <div className="my-3 border-t border-dashed border-neutral-400" />
      <p className="text-center">{SHOP.receiptFooter}</p>
      <p className="mt-1 text-center text-[10px] text-neutral-500">
        CAISSEBOKA242 · ID {sale.id.slice(0, 8)}
      </p>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span>{label}</span>
      <span className="whitespace-nowrap">{value}</span>
    </div>
  )
}

export function ReceiptDialog({
  sale,
  open,
  onOpenChange,
  onNewSale,
  allowRefund = false,
}: {
  sale: Sale | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onNewSale?: () => void
  allowRefund?: boolean
}) {
  const online = useOnline()
  const { customerHistory } = useCaisse()
  const [refunding, setRefunding] = useState(false)
  const [reason, setReason] = useState('')

  if (!sale) return null
  const customer = customerHistory.find((c) => c.id === sale.customerId)

  function shareWhatsApp() {
    if (!sale) return
    const phone = customer?.phone.replace(/\D/g, '') ?? ''
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(receiptText(sale))}`
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  function confirmRefund() {
    if (!sale) return
    refundSale(sale, reason.trim() || 'Sans motif')
    toast.success(`Vente ${sale.number} annulée`, {
      description: 'Le stock a été réintégré et l’opération est conservée dans l’historique.',
    })
    setRefunding(false)
    setReason('')
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setRefunding(false)
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-h-[94dvh] gap-4 overflow-y-auto bg-muted sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-navy">
            {onNewSale ? 'Vente enregistrée' : `Reçu ${sale.number}`}
          </DialogTitle>
          <DialogDescription>
            {onNewSale
              ? `${money(sale.total)} encaissés. Imprimez ou partagez le reçu.`
              : 'Réimprimez, partagez ou annulez cette vente.'}
          </DialogDescription>
        </DialogHeader>

        <Ticket sale={sale} />

        {refunding ? (
          <div className="space-y-3 rounded-lg border border-destructive/30 bg-card p-4">
            <Label htmlFor="refund-reason">Motif de l’annulation</Label>
            <Textarea
              id="refund-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex. : produit défectueux, erreur de caisse…"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setRefunding(false)}>
                Retour
              </Button>
              <Button variant="destructive" onClick={confirmRefund}>
                Confirmer le remboursement
              </Button>
            </div>
          </div>
        ) : (
          <DialogFooter className="grid grid-cols-2 gap-2 sm:grid-cols-2">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Imprimer
            </Button>
            <Button
              variant="outline"
              onClick={shareWhatsApp}
              disabled={!online}
              title={online ? undefined : 'WhatsApp nécessite une connexion Internet'}
              className="border-[#25D366]/40 text-[#128C7E] hover:bg-[#25D366]/10 hover:text-[#128C7E]"
            >
              <MessageCircle /> WhatsApp
            </Button>
            {allowRefund && sale.status === 'payee' && (
              <Button
                variant="ghost"
                className="col-span-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setRefunding(true)}
              >
                <RotateCcw /> Annuler et rembourser
              </Button>
            )}
            {onNewSale && (
              <Button
                className="col-span-2 h-11 bg-orange text-navy hover:bg-orange/90"
                onClick={onNewSale}
              >
                <ShoppingCart /> Nouvelle vente
              </Button>
            )}
          </DialogFooter>
        )}
        {!online && !refunding && (
          <p className="text-center text-xs text-muted-foreground">
            Hors ligne : le partage WhatsApp sera disponible au retour de la connexion.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
