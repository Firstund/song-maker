import { loadSettings, saveSettings, type Settings } from '../lib/settings'
import { GeminiHttpError, geminiGenerate } from './geminiApi'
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
  }
  try {
    const { text, raw } = await geminiGenerate({
      key: s.geminiKey,
      model: s.geminiModel,
      body,
      json: req.json,
      temperature: 0.9,
      signal,
      onModelChange: (model) => {
        s.geminiModel = model
        saveSettings({ ...loadSettings(), geminiModel: model })
        window.dispatchEvent(new CustomEvent('gemini-model-changed', { detail: model }))
      },
    })
    if (!text) {
      const fr = (raw as { candidates?: { finishReason?: string }[] })?.candidates?.[0]?.finishReason ?? ''
      throw new AIError('Gemini가 빈 답을 보냈어요. (안전 필터에 걸렸을 수 있어요) ' + fr)
    }
    return text
  } catch (e) {
    if (e instanceof GeminiHttpError) {
      const msg = e.message
      if (e.status === 429) throw new AIError('Gemini 무료 사용량을 다 썼어요. 잠시 뒤(또는 내일) 다시 해 보세요. ' + msg)
      if ((e.status === 400 || e.status === 403) && /API key/i.test(msg)) throw new AIError('Gemini API 키가 올바르지 않아요. 설정에서 다시 확인해 주세요.')
      throw new AIError(`Gemini 오류 (${e.status}): ${msg}`)
    }
    throw e
  }
}
