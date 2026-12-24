import { Camera } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

interface DetectedBarcode {
  rawValue: string
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>
}
type BarcodeDetectorCtor = new (opts?: { formats?: string[] }) => BarcodeDetectorLike

function getDetector(): BarcodeDetectorCtor | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
}

/** Lecture par caméra disponible (Chrome Android, Edge, Samsung Internet…). */
export function cameraScanSupported() {
  return Boolean(getDetector()) && Boolean(navigator.mediaDevices?.getUserMedia)
}

export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    const Detector = getDetector()
    if (!Detector) return
    let stream: MediaStream | null = null
    let timer: number | undefined
    let stopped = false
    setError(null)

    const detector = new Detector({
      formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code'],
    })

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then(async (s) => {
        if (stopped) {
          s.getTracks().forEach((t) => t.stop())
          return
        }
        stream = s
        const video = videoRef.current
        if (!video) return
        video.srcObject = s
        await video.play()
        const tick = async () => {
          if (stopped) return
          try {
            const codes = await detector.detect(video)
            if (codes[0]?.rawValue) {
              onDetected(codes[0].rawValue)
              return
            }
          } catch {
            /* image non exploitable, on réessaie */
          }
          timer = window.setTimeout(tick, 250)
        }
        tick()
      })
      .catch(() =>
        setError(
          "Impossible d'accéder à la caméra. Autorisez la caméra pour ce site, ou utilisez une douchette.",
        ),
      )

    return () => {
      stopped = true
      window.clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [open, onDetected])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-navy">
            <Camera className="size-5 text-orange" /> Scanner un code-barres
          </DialogTitle>
          <DialogDescription>Placez le code-barres du produit dans le cadre.</DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="rounded-lg bg-destructive/10 p-4 text-sm text-destructive">{error}</p>
        ) : (
          <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-navy-deep">
            <video ref={videoRef} className="size-full object-cover" muted playsInline />
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-lg border-2 border-orange shadow-[0_0_0_999px_rgb(0_0_0/0.35)]" />
            <div className="pointer-events-none absolute inset-x-10 top-1/2 h-0.5 bg-orange/80" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
