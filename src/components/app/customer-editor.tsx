import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { saveCustomer } from '@/lib/store'
import type { Customer } from '@/lib/types'

export function CustomerEditor({ customer, onClose }: { customer?: Customer; onClose: () => void }) {
  const [name, setName] = useState(customer?.name ?? '')
  const [phone, setPhone] = useState(customer?.phone ?? '')
  const [address, setAddress] = useState(customer?.address ?? '')
  const [balance, setBalance] = useState(String(customer?.balance ?? 0))
  const [notes, setNotes] = useState(customer?.notes ?? '')
  const [error, setError] = useState('')

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = saveCustomer({ name, phone, address, balance: Number(balance), notes }, customer?.id)
    if (result) setError(result)
    else onClose()
  }

  return (
    <section aria-label={customer ? 'Modifier le client' : 'Ajouter un client'} className="rounded-xl border bg-card p-4 sm:p-6">
      <h2 className="text-xl font-bold text-navy">{customer ? 'Modifier le client' : 'Nouveau client'}</h2>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium">Nom
          <Input required value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Téléphone
          <Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Adresse
          <Input value={address} onChange={(event) => setAddress(event.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium">Solde
          <Input required type="number" min="0" step="any" value={balance} onChange={(event) => setBalance(event.target.value)} />
        </label>
        <label className="space-y-1 text-sm font-medium sm:col-span-2">Notes
          <Input value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit">Enregistrer</Button>
          <Button type="button" variant="outline" onClick={onClose}>Annuler</Button>
        </div>
      </form>
    </section>
  )
}
