import { uid } from './id'
import type { Attachment } from '../types'

/** 큰 사진을 긴 변 1024px JPEG로 줄인다 (AI 전송량·저장 공간 절약) */
export async function fileToAttachment(file: File, max = 1024): Promise<Attachment> {
  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image()
      i.onload = () => res(i)
      i.onerror = () => rej(new Error('이미지를 열지 못했어요: ' + file.name))
      i.src = url
    })
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
    const w = Math.max(1, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const cv = document.createElement('canvas')
    cv.width = w
    cv.height = h
    const ctx = cv.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    return { id: uid('a'), kind: 'image', name: file.name, dataUrl: cv.toDataURL('image/jpeg', 0.85) }
  } finally {
    URL.revokeObjectURL(url)
  }
}
