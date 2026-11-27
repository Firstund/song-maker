import type { Settings } from '../lib/settings'
import { geminiComplete } from './gemini'
import { mockComplete } from './mock'
import { openaiComplete } from './openai'
import type { AIRequest } from './types'

export const PROVIDER_INFO = {
  gemini: { label: 'Gemini (무료 키, 추천)', images: true, audio: true },
  'openai-compat': { label: 'LM Studio / OpenAI 호환 (내 PC)', images: true, audio: false },
  openai: { label: 'OpenAI (유료 API 키)', images: true, audio: false },
  mock: { label: '테스트용 모의 AI (키 없이 화면만 체험)', images: true, audio: false },
} as const

export function complete(req: AIRequest, s: Settings, signal?: AbortSignal): Promise<string> {
  switch (s.provider) {
    case 'gemini':
      return geminiComplete(req, s, signal)
    case 'openai-compat':
      return openaiComplete(req, { baseUrl: s.compatBaseUrl, key: s.compatKey, model: s.compatModel, local: true }, signal)
    case 'openai':
      return openaiComplete(req, { baseUrl: 'https://api.openai.com/v1', key: s.openaiKey, model: s.openaiModel, local: false }, signal)
    default:
      return mockComplete(req)
  }
}
