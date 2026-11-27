export type LyricLang = 'ko' | 'en' | 'ja' | 'ko-en' | 'other'

export const LANG_LABEL: Record<LyricLang, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  'ko-en': '한국어+영어 혼합',
  other: '기타(대화로 지정)',
}

export interface Section {
  id: string
  /** Suno meta tag name, e.g. "Intro", "Verse 1", "Chorus" */
  tag: string
  /** 한국어 설명용 이름 */
  label: string
  mood: string
  instruments: string
  /** 연출/진행 방향 (한국어) */
  direction: string
  /** Suno 메타태그 안에 넣을 짧은 영어 힌트 (예: "soft piano, rain ambience") */
  hint: string
  /** 보컬 곡일 때만 */
  lyrics: string
}

export interface Concept {
  title: string
  summary: string
  genre: string
  subgenres: string[]
  bpm: number
  key: string
  mood: string[]
  instruments: string[]
  vocalType: string
  emotionalArc: string
  /** Suno 스타일 칸에 쓸 영어 태그 */
  styleTags: string[]
  excludeStyles: string[]
  sections: Section[]
  notes: string
}

export interface Version {
  id: string
  n: number
  createdAt: number
  /** 왜 생겼는지 (예: "AI 첫 컨셉", "후렴 다시 쓰기") */
  reason: string
  vocal: boolean
  language: LyricLang
  concept: Concept
  approved?: boolean
}

export interface Attachment {
  id: string
  kind: 'image'
  name: string
  /** 축소된 JPEG data URL */
  dataUrl: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  text: string
  attachments: Attachment[]
  createdAt: number
  versionId?: string
  error?: boolean
}

export interface Take {
  id: string
  versionId: string
  name: string
  mime: string
  size: number
  duration: number
  peaks: number[]
  stats: { rmsDb: number; peakDb: number }
  comment: string
  feedback?: TakeFeedback
  createdAt: number
}

export interface TakeFeedback {
  summary: string
  good: string[]
  improve: string[]
  nextStyleIdea: string
  createdAt: number
}

export interface Project {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  vocal: boolean
  language: LyricLang
  messages: ChatMessage[]
  versions: Version[]
  takes: Take[]
  final?: { versionId: string; takeId?: string; at: number }
}
