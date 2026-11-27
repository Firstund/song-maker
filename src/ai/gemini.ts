import type { Settings } from '../lib/settings'
import { AIError, type AIRequest } from './types'

export async function geminiComplete(req: AIRequest, s: Settings, signal?: AbortSignal): Promise<string> {
  if (!s.geminiKey) throw new AIError('설정에서 Gemini API 키를 먼저 넣어 주세요.')
  const parts = req.parts.map((p) => {
    if (p.type === 'text') return { text: p.text }
    if (p.type === 'image') {
      const [head, data] = p.dataUrl.split(',')
      const mime = head.match(/data:(.*?);/)?.[1] ?? 'image/jpeg'
      return { inline_data: { mime_type: mime, data } }
    }
    return { inline_data: { mime_type: p.mime, data: p.base64 } }
  })
  const body = {
    system_instruction: { parts: [{ text: req.system }] },
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.9,
      ...(req.json ? { responseMimeType: 'application/json' } : {}),
    },
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(s.geminiModel)}:generateContent`
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': s.geminiKey },
    body: JSON.stringify(body),
    signal,
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) {
    const msg = j?.error?.message ?? r.statusText
    if (r.status === 429) throw new AIError('Gemini 무료 사용량을 다 썼어요. 잠시 뒤(또는 내일) 다시 해 보세요. ' + msg)
    if (r.status === 400 && /API key/i.test(msg)) throw new AIError('Gemini API 키가 올바르지 않아요. 설정에서 다시 확인해 주세요.')
    throw new AIError(`Gemini 오류 (${r.status}): ${msg}`)
  }
  const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new AIError('Gemini가 빈 답을 보냈어요. (안전 필터에 걸렸을 수 있어요) ' + (j?.candidates?.[0]?.finishReason ?? ''))
  return text
}
