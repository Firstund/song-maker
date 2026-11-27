import type { Concept, Version } from '../types'
import type { GenPackage, GeneratorBackend } from './types'

export const SUNO_LIMITS = { style: 1000, exclude: 1000, lyrics: 5000, title: 80 }
export const SUNO_CREATE_URL = 'https://suno.com/create'

const clean = (s: string) => s.replace(/[[\]{}]/g, '').replace(/\s+/g, ' ').trim()

/** 쉼표 단위로 잘라서 limit 안에 맞춘다. 앞쪽(중요한 태그)부터 남긴다. */
export function fitTags(tags: string[], limit: number): { text: string; dropped: string[] } {
  const seen = new Set<string>()
  const out: string[] = []
  const dropped: string[] = []
  for (const raw of tags) {
    const t = clean(raw)
    if (!t || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    const next = out.length ? out.join(', ') + ', ' + t : t
    if (next.length <= limit) out.push(t)
    else dropped.push(t)
  }
  return { text: out.join(', '), dropped }
}

export function styleTagList(c: Concept, vocal: boolean): string[] {
  const isTempo = (t: string) => /\b\d{2,3}\s*bpm\b/i.test(t)
  return [
    ...c.styleTags.filter((t) => !isTempo(t)),
    c.bpm ? `${c.bpm} bpm` : '',
    c.genre,
    ...c.subgenres,
    ...c.mood,
    ...c.instruments,
    c.key,
    vocal ? c.vocalType : 'instrumental',
    vocal ? '' : 'no vocals',
  ].filter(Boolean)
}

export function buildLyrics(c: Concept, vocal: boolean): string {
  const blocks: string[] = []
  if (!vocal) blocks.push('[Instrumental]')
  for (const s of c.sections) {
    const hint = clean(s.hint)
    const head = hint ? `[${clean(s.tag)}: ${hint}]` : `[${clean(s.tag)}]`
    if (vocal) {
      const body = s.lyrics.trim()
      blocks.push(body ? `${head}\n${body}` : head)
    } else blocks.push(head)
  }
  if (!vocal || !/outro|end/i.test(c.sections.at(-1)?.tag ?? '')) blocks.push('[End]')
  return blocks.join('\n\n')
}

export function buildSunoPackage(v: Version, opts: { styleLimit: number }): GenPackage {
  const c = v.concept
  const warnings: string[] = []
  const style = fitTags(styleTagList(c, v.vocal), opts.styleLimit)
  if (style.dropped.length) warnings.push(`스타일 칸 글자 수(${opts.styleLimit}자) 때문에 뺀 태그: ${style.dropped.join(', ')}`)
  const excl = fitTags([...c.excludeStyles, ...(v.vocal ? [] : ['vocals', 'singing'])], SUNO_LIMITS.exclude)
  let lyrics = buildLyrics(c, v.vocal)
  if (lyrics.length > SUNO_LIMITS.lyrics) {
    warnings.push(`가사가 ${lyrics.length}자라서 Suno 한도(${SUNO_LIMITS.lyrics}자)에 맞게 뒤를 잘랐어요. 구조를 줄이는 걸 추천해요.`)
    lyrics = lyrics.slice(0, SUNO_LIMITS.lyrics)
  } else if (lyrics.length > 3000) warnings.push('가사가 3000자를 넘으면 Suno가 빠르게 몰아 부를 수 있어요.')
  let title = c.title.trim()
  if (title.length > SUNO_LIMITS.title) {
    title = title.slice(0, SUNO_LIMITS.title)
    warnings.push('제목을 80자로 줄였어요.')
  }
  return { title, style: style.text, exclude: excl.text, lyrics, instrumental: !v.vocal, warnings }
}

export const sunoBackend: GeneratorBackend = {
  id: 'suno',
  label: 'Suno (복사해서 붙여넣기)',
  automatic: false,
  buildPackage: buildSunoPackage,
}
