import { useEffect, useState } from 'react'

const TRIAL_KEY = 'caisseboka242:trial-start'
const TRIAL_MS = 7 * 24 * 60 * 60 * 1000

export function TrialStatus() {
  const [start, setStart] = useState<number | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    let started = Date.now()
    try {
      const saved = Number(window.localStorage.getItem(TRIAL_KEY))
      if (Number.isFinite(saved) && saved > 0 && saved <= started) started = saved
      else window.localStorage.setItem(TRIAL_KEY, String(started))
    } catch {
      // The display still works for this visit if storage is unavailable.
    }
    setStart(started)
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  if (start === null) return null
  const remaining = Math.max(0, start + TRIAL_MS - now)
  const days = Math.ceil(remaining / (24 * 60 * 60 * 1000))
  return (
    <aside className="flex flex-wrap items-center justify-between gap-2 border-b bg-orange/10 px-4 py-3 text-sm sm:px-6">
      <div role="status">
        <p className="font-semibold text-navy">{days > 0 ? `Essai gratuit · ${days} jour${days > 1 ? 's' : ''} restant${days > 1 ? 's' : ''}` : 'Essai de démonstration terminé'}</p>
        <p className="text-xs text-muted-foreground">Abonnement : paiement non connecté · 5 000 XOF / mois</p>
      </div>
      <a href="/#abonnement" className="font-semibold text-orange underline underline-offset-4">Voir l’abonnement</a>
    </aside>
  )
}
