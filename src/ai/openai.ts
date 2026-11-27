import type { AIRequest } from './types'
import { AIError } from './types'

/** OpenAI Chat Completions 호환 (LM Studio, OpenAI 등) */
export async function openaiComplete(
  req: AIRequest,
  cfg: { baseUrl: string; key: string; model: string; local: boolean },
  signal?: AbortSignal,
): Promise<string> {
  const content = req.parts
    .filter((p) => p.type !== 'audio')
    .map((p) =>
      p.type === 'text' ? { type: 'text', text: p.text } : { type: 'image_url', image_url: { url: (p as { dataUrl: string }).dataUrl } },
    )
  const body: Record<string, unknown> = {
    model: cfg.model,
    temperature: 0.8,
    messages: [
      { role: 'system', content: req.system },
      { role: 'user', content },
    ],
  }
  if (req.json && !cfg.local) body.response_format = { type: 'json_object' }
  let r: Response
  try {
    r = await fetch(cfg.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(cfg.key ? { Authorization: `Bearer ${cfg.key}` } : {}) },
      body: JSON.stringify(body),
      signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new AIError(
      cfg.local
        ? 'LM Studio에 연결하지 못했어요. ① LM Studio Developer 탭에서 서버가 Running인지 ② Settings의 Enable CORS가 켜져 있는지 ③ 이 페이지를 그 PC의 브라우저에서 열었는지 확인해 주세요. (크롬이 "로컬 네트워크 접근" 허용을 물으면 허용)'
        : '서버에 연결하지 못했어요: ' + (e as Error).message,
    )
  }
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new AIError(`AI 서버 오류 (${r.status}): ${j?.error?.message ?? j?.error ?? r.statusText}`)
  const text = j?.choices?.[0]?.message?.content
  if (!text) throw new AIError('AI가 빈 답을 보냈어요.')
  return typeof text === 'string' ? text : JSON.stringify(text)
}
