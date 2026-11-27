/**
 * Suno v6 Advanced 화면에는 "Exclude styles" 칸이 없어서
 * 스타일 + 제외 스타일을 한 줄로 합친다: "instrumental, city pop, ..., no vocals, no edm"
 */

const NEG_PREFIX = /^(?:no|without|not|non|avoid|exclude|excluding)[\s-]+/i

const clean = (s: string) =>
  s
    .replace(/[[\]{}"]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** 제외 항목 하나를 기본형으로: "No Vocals" / "without vocals" → "vocals" */
export function excludeBase(s: string): string {
  let t = clean(s).toLowerCase()
  while (NEG_PREFIX.test(t)) t = t.replace(NEG_PREFIX, '').trim()
  return t
}

export const isNegativeTag = (s: string) => NEG_PREFIX.test(clean(s))

// 같은 소리를 꾸미는 말들. 이것만 다르면 거의 같은 태그로 본다.
const MODIFIERS = new Set(
  (
    'distorted overdriven fuzzy fuzz crunchy gritty heavy punchy hard soft warm deep big fat thick booming boomy driving ' +
    'tight crisp lush aggressive mellow gentle light smooth subtle huge massive powerful strong dirty saturated filtered ' +
    'airy breathy dreamy wide layered rich groovy bouncy chunky raw analog analogue vintage modern retro' +
    ' sub' // "sub bass" ≈ "bass"
  ).split(/\s+/),
)
// 같은 걸 다르게 부르는 말
const ALIASES: [RegExp, string][] = [
  [/\b808s?\b(?:\s+(?:bass|kick|drums?))?/g, '808'],
  [/\bdrum machine\b/g, 'drum machine'],
  [/\b(?:vocals|vocal|voice|singing|singer)\b/g, 'vocal'],
  [/\b(?:drums|drum kit|drum)\b/g, 'drums'],
  [/\b(?:guitars)\b/g, 'guitar'],
  [/\b(?:synths|synthesizers?|synth)\b/g, 'synth'],
  [/\b(?:pads)\b/g, 'pad'],
  [/\b(?:keys)\b/g, 'keys'],
  [/\b(?:beats)\b/g, 'beat'],
  [/\belectronic dance music\b/g, 'edm'],
  [/\bhip[\s-]?hop\b/g, 'hip-hop'],
  [/\blo[\s-]?fi\b/g, 'lofi'],
  [/\bbpm\b/g, 'bpm'],
]

/** 근사 중복 판정용 키 */
export function styleKey(tag: string): string {
  let t = clean(tag).toLowerCase()
  for (const [re, to] of ALIASES) t = t.replace(re, to)
  const words = t.split(/[\s,/]+/).filter((w) => w && !MODIFIERS.has(w))
  if (/\d+\s*bpm/.test(t)) return 'tempo'
  return (words.length ? words : t.split(/\s+/)).sort().join(' ')
}

/** 대소문자/완전 중복 + 꾸밈말만 다른 근사 중복 제거. 앞쪽(중요한 것)을 남긴다. */
export function dedupeStyles(tags: string[]): { kept: string[]; removed: string[] } {
  const seen = new Set<string>()
  const kept: string[] = []
  const removed: string[] = []
  for (const raw of tags) {
    const t = clean(raw)
    if (!t) continue
    const k = styleKey(t)
    if (seen.has(k)) {
      removed.push(t)
      continue
    }
    seen.add(k)
    kept.push(t)
  }
  return { kept, removed }
}

/** 제외 목록 정리: 접두어 제거, 소문자, 중복 제거 → 기본형 배열 */
export function normalizeExcludes(items: string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const it of items) {
    for (const part of String(it).split(',')) {
      const b = excludeBase(part)
      if (!b) continue
      const k = styleKey(b)
      if (seen.has(k)) continue
      seen.add(k)
      out.push(b)
    }
  }
  return out
}

export interface MergedStyles {
  text: string
  positives: string[]
  negatives: string[] // "no x" 형태
  dropped: string[] // 글자 수 때문에 뺀 것
  deduped: string[] // 중복이라 뺀 것
}

/**
 * 하나의 스타일 문자열로 합친다.
 * - 연주곡이면 "instrumental"이 맨 앞, "no vocals" 자동 포함
 * - 제외 항목은 모두 "no "로 시작
 * - limit를 넘으면 뒤쪽 일반 태그부터 뺀다 ("no" 태그는 최대한 유지)
 */
export function mergeStyles(positiveIn: string[], excludeIn: string[], opts: { instrumental: boolean; limit: number }): MergedStyles {
  // 일반 태그 쪽에 섞여 들어온 "no x"는 제외 목록으로 옮긴다
  const pos0: string[] = []
  const exc0 = [...excludeIn]
  for (const t of positiveIn) (isNegativeTag(t) ? exc0 : pos0).push(t)
  if (opts.instrumental) exc0.unshift('vocals')

  let excludes = normalizeExcludes(exc0)
  if (opts.instrumental) {
    // "vocals" 기본형을 맨 앞으로
    excludes = ['vocals', ...excludes.filter((e) => styleKey(e) !== styleKey('vocals'))]
  }
  const exKeys = new Set(excludes.map(styleKey))

  const filtered = pos0.filter((t) => {
    const k = styleKey(t)
    if (exKeys.has(k)) return false // 빼라고 한 걸 넣으라고도 하면 뺀다
    if (opts.instrumental && /\bvocal\b/.test(k)) return false
    if (opts.instrumental && /^instrumental$/i.test(clean(t))) return false
    return true
  })
  const { kept, removed } = dedupeStyles(opts.instrumental ? ['instrumental', ...filtered] : filtered)
  const negatives = excludes.map((e) => 'no ' + e)

  // 글자 수 맞추기: no 태그 먼저 자리를 잡고, 남는 자리에 일반 태그를 앞에서부터
  const sep = ', '
  const dropped: string[] = []
  let negs = [...negatives]
  const negLen = () => (negs.length ? negs.join(sep).length : 0)
  // 일반 태그 최소 몇 개는 남기도록 no 태그가 너무 길면 뒤에서 자른다 (limit의 60%까지만)
  while (negs.length > 1 && negLen() > opts.limit * 0.6) dropped.push(negs.pop()!)
  const budget = opts.limit - negLen() - (negs.length ? sep.length : 0)
  const pos: string[] = []
  for (const t of kept) {
    const next = pos.length ? pos.join(sep).length + sep.length + t.length : t.length
    if (next <= budget) pos.push(t)
    else dropped.push(t)
  }
  const text = [...pos, ...negs].join(sep)
  return { text, positives: pos, negatives: negs, dropped, deduped: removed }
}
