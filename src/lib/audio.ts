export interface AudioInfo {
  duration: number
  peaks: number[]
  stats: { rmsDb: number; peakDb: number }
}

const db = (v: number) => (v > 0 ? Math.round(20 * Math.log10(v) * 10) / 10 : -99)

/** 음원을 디코딩해 길이, 파형(막대 n개), 평균/최대 음량을 계산 */
export async function analyzeAudio(blob: Blob, bars = 160): Promise<AudioInfo> {
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  const ctx = new Ctx()
  try {
    const buf = await ctx.decodeAudioData(await blob.arrayBuffer())
    const ch = buf.getChannelData(0)
    const step = Math.max(1, Math.floor(ch.length / bars))
    const peaks: number[] = []
    let sumSq = 0
    let peak = 0
    for (let b = 0; b < bars; b++) {
      let m = 0
      const end = Math.min(ch.length, (b + 1) * step)
      for (let i = b * step; i < end; i++) {
        const v = Math.abs(ch[i])
        if (v > m) m = v
      }
      peaks.push(Math.round(m * 1000) / 1000)
    }
    for (let i = 0; i < ch.length; i += 16) {
      const v = ch[i]
      sumSq += v * v
      if (Math.abs(v) > peak) peak = Math.abs(v)
    }
    const rms = Math.sqrt(sumSq / Math.ceil(ch.length / 16))
    return { duration: buf.duration, peaks, stats: { rmsDb: db(rms), peakDb: db(peak) } }
  } finally {
    void ctx.close()
  }
}

export const fmtTime = (s: number) => {
  if (!isFinite(s)) return '-'
  const m = Math.floor(s / 60)
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}

export const blobToBase64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1] ?? '')
    r.onerror = () => rej(r.error)
    r.readAsDataURL(b)
  })
