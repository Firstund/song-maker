/** 모델이 ```json 펜스나 앞뒤 설명을 붙여도 JSON만 꺼낸다. */
export function extractJson<T = unknown>(text: string): T {
  let t = text.trim()
  // Qwen3 등 thinking 모델의 <think> 블록 제거
  t = t.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fence) t = fence[1].trim()
  try {
    return JSON.parse(t) as T
  } catch {
    /* fallthrough */
  }
  const start = t.search(/[[{]/)
  if (start < 0) throw new Error('AI 응답에서 JSON을 찾지 못했어요.')
  const open = t[start]
  const close = open === '{' ? '}' : ']'
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < t.length; i++) {
    const c = t[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') inStr = true
    else if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) {
        const chunk = t.slice(start, i + 1).replace(/,\s*([}\]])/g, '$1')
        return JSON.parse(chunk) as T
      }
    }
  }
  throw new Error('AI 응답의 JSON이 중간에 끊겼어요.')
}
