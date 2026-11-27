import { useEffect, useRef } from 'react'

export default function Waveform({ peaks, progress }: { peaks: number[]; progress: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const dpr = window.devicePixelRatio || 1
    const w = cv.clientWidth
    const h = cv.clientHeight
    cv.width = w * dpr
    cv.height = h * dpr
    const ctx = cv.getContext('2d')!
    ctx.scale(dpr, dpr)
    ctx.clearRect(0, 0, w, h)
    const n = peaks.length || 1
    const bw = w / n
    const max = Math.max(0.01, ...peaks)
    peaks.forEach((pk, i) => {
      const bh = Math.max(2, (pk / max) * (h - 4))
      ctx.fillStyle = i / n < progress ? '#a48bff' : '#4a4460'
      ctx.fillRect(i * bw + 0.5, (h - bh) / 2, Math.max(1, bw - 1), bh)
    })
  }, [peaks, progress])
  return <canvas ref={ref} className="wave" />
}
