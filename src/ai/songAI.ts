import type { Settings } from '../lib/settings'
import { uid } from '../lib/id'
import type { Attachment, ChatMessage, Concept, LyricLang, Section, TakeFeedback } from '../types'
import { complete } from './index'
import { extractJson } from './parse'
import { isNegativeTag, normalizeExcludes } from '../generators/styles'
import { baseSystem, conceptUser, reviseUser, sectionUser, takeSystem, takeUser } from './prompts'
import type { AIPart, AIRequest } from './types'

const arr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(String).filter(Boolean) : typeof v === 'string' && v ? v.split(/\s*,\s*/) : []
const str = (v: unknown) => (v == null ? '' : Array.isArray(v) ? v.join('\n') : String(v))

export function normalizeSection(raw: Record<string, unknown>, vocal: boolean, keepId?: string): Section {
  return {
    id: keepId ?? uid('s'),
    tag: str(raw.tag).replace(/^\[|\]$/g, '').trim() || 'Verse',
    label: str(raw.label) || str(raw.tag),
    mood: str(raw.mood),
    instruments: str(raw.instruments),
    direction: str(raw.direction),
    hint: str(raw.hint),
    lyrics: vocal ? str(raw.lyrics).replace(/\\n/g, '\n') : '',
  }
}

export function normalizeConcept(raw: Record<string, unknown>, vocal: boolean, prev?: Concept): Concept {
  const secs = Array.isArray(raw.sections) ? (raw.sections as Record<string, unknown>[]) : []
  const tags = arr(raw.styleTags)
  const bpm = Number(String(raw.bpm ?? '').match(/\d+/)?.[0] ?? 0)
  return {
    title: str(raw.title) || prev?.title || '제목 미정',
    summary: str(raw.summary),
    genre: str(raw.genre),
    subgenres: arr(raw.subgenres),
    bpm: bpm || prev?.bpm || 100,
    key: str(raw.key),
    mood: arr(raw.mood),
    instruments: arr(raw.instruments),
    vocalType: vocal ? str(raw.vocalType) : '',
    emotionalArc: str(raw.emotionalArc),
    styleTags: tags.filter((t) => !isNegativeTag(t)),
    // 내부에는 "no" 없이 기본형으로 저장, Suno 문자열 만들 때 "no "를 붙인다
    excludeStyles: normalizeExcludes([...arr(raw.excludeStyles), ...tags.filter(isNegativeTag)]),
    sections: secs.map((s, i) => normalizeSection(s, vocal, prev?.sections[i]?.tag === str(s.tag) ? prev.sections[i].id : undefined)),
    notes: str(raw.notes),
  }
}

async function askJson<T>(req: AIRequest, s: Settings, signal?: AbortSignal): Promise<T> {
  const first = await complete(req, s, signal)
  try {
    return extractJson<T>(first)
  } catch {
    // 작은 로컬 모델이 형식을 어기면 한 번만 다시 요청
    const again = await complete(
      { ...req, parts: [...req.parts, { type: 'text', text: '앞선 답이 JSON 형식이 아니었다. 설명 없이 JSON 하나만 다시 출력해라.' }] },
      s,
      signal,
    )
    return extractJson<T>(again)
  }
}

/** 대화 속 사용자 메시지를 참고 자료 텍스트 + 이미지로 정리 */
export function collectRefs(messages: ChatMessage[]): { text: string; images: Attachment[] } {
  const users = messages.filter((m) => m.role === 'user')
  const text = users.map((m, i) => `${i + 1}. ${m.text}`.trim()).filter((t) => !/^\d+\.$/.test(t)).join('\n')
  const images = users.flatMap((m) => m.attachments).slice(-8)
  return { text, images }
}

const imageParts = (imgs: Attachment[]): AIPart[] => imgs.map((a) => ({ type: 'image', dataUrl: a.dataUrl }))

export async function generateConcept(
  messages: ChatMessage[],
  vocal: boolean,
  lang: LyricLang,
  s: Settings,
  signal?: AbortSignal,
): Promise<Concept> {
  const { text, images } = collectRefs(messages)
  const raw = await askJson<Record<string, unknown>>(
    {
      task: 'concept',
      system: baseSystem(vocal, lang),
      parts: [{ type: 'text', text: conceptUser(text, images.length) }, ...imageParts(images)],
      json: true,
      meta: { vocal, refs: text, imageCount: images.length },
    },
    s,
    signal,
  )
  return normalizeConcept(raw, vocal)
}

export async function reviseConcept(
  c: Concept,
  feedback: string,
  messages: ChatMessage[],
  newImages: Attachment[],
  vocal: boolean,
  lang: LyricLang,
  s: Settings,
  converting?: 'to-vocal' | 'to-inst',
  signal?: AbortSignal,
): Promise<{ concept: Concept; changeSummary: string }> {
  const { text } = collectRefs(messages)
  const raw = await askJson<Record<string, unknown>>(
    {
      task: 'revise',
      system: baseSystem(vocal, lang),
      parts: [{ type: 'text', text: reviseUser(c, feedback, text, converting) }, ...imageParts(newImages)],
      json: true,
      meta: { vocal, concept: c, feedback, converting },
    },
    s,
    signal,
  )
  const inner = (raw.concept && typeof raw.concept === 'object' ? raw.concept : raw) as Record<string, unknown>
  return { concept: normalizeConcept(inner, vocal, c), changeSummary: str(raw.changeSummary) || '피드백을 반영했어요.' }
}

export async function regenerateSection(
  c: Concept,
  index: number,
  feedback: string,
  vocal: boolean,
  lang: LyricLang,
  s: Settings,
  signal?: AbortSignal,
): Promise<Section> {
  const raw = await askJson<Record<string, unknown>>(
    {
      task: 'section',
      system: baseSystem(vocal, lang),
      parts: [{ type: 'text', text: sectionUser(c, index, feedback) }],
      json: true,
      meta: { vocal, section: c.sections[index], feedback },
    },
    s,
    signal,
  )
  const sec = (raw.section && typeof raw.section === 'object' ? raw.section : raw) as Record<string, unknown>
  return normalizeSection(sec, vocal, c.sections[index].id)
}

export async function takeFeedback(
  c: Concept,
  stylePrompt: string,
  comment: string,
  info: string,
  audio: { mime: string; base64: string } | null,
  s: Settings,
  signal?: AbortSignal,
): Promise<TakeFeedback> {
  const parts: AIPart[] = [{ type: 'text', text: takeUser(c, stylePrompt, comment, info, Boolean(audio)) }]
  if (audio) parts.push({ type: 'audio', ...audio })
  const raw = await askJson<Record<string, unknown>>(
    { task: 'take-feedback', system: takeSystem(), parts, json: true, meta: { comment } },
    s,
    signal,
  )
  return {
    summary: str(raw.summary),
    good: arr(raw.good),
    improve: arr(raw.improve),
    nextStyleIdea: str(raw.nextStyleIdea),
    createdAt: Date.now(),
  }
}
