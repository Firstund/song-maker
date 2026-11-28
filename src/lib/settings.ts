import { DEFAULT_GEMINI_MODEL, migrateGeminiModel } from '../ai/geminiApi'

export type ProviderId = 'gemini' | 'openai-compat' | 'openai' | 'mock'

export interface Settings {
  provider: ProviderId
  geminiKey: string
  geminiModel: string
  compatBaseUrl: string
  compatKey: string
  compatModel: string
  openaiKey: string
  openaiModel: string
  /** Suno 스타일 칸 글자 수 제한 (v4.5 이후 1000, 예전 모델 200) */
  sunoStyleLimit: number
  localGenUrl: string
}

export const DEFAULT_SETTINGS: Settings = {
  provider: 'gemini',
  geminiKey: '',
  geminiModel: DEFAULT_GEMINI_MODEL,
  compatBaseUrl: 'http://localhost:1234/v1',
  compatKey: 'lm-studio',
  compatModel: 'qwen/qwen3-vl-8b',
  openaiKey: '',
  openaiModel: 'gpt-4.1-mini',
  sunoStyleLimit: 1000,
  localGenUrl: 'http://localhost:7860',
}

const KEY = 'song-maker.settings'

export function loadSettings(): Settings {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const merged = { ...DEFAULT_SETTINGS, ...s }
    return { ...merged, geminiModel: migrateGeminiModel(merged.geminiModel) }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(KEY, JSON.stringify(s))
}

/** 테스트용: URL에 ?mock=1 을 붙이면 모의 AI로 시작 */
export function applyUrlOverrides(s: Settings): Settings {
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('mock') === '1')
    return { ...s, provider: 'mock' }
  return s
}
