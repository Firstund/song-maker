import { describe, expect, it } from 'vitest'
import { extractJson } from '../src/ai/parse'
import { mockComplete } from '../src/ai/mock'
import { normalizeConcept } from '../src/ai/songAI'
import { buildSunoPackage, fitTags } from '../src/generators/suno'
import { lineDiff } from '../src/lib/diff'
import { dedupeStyles, mergeStyles, normalizeExcludes } from '../src/generators/styles'
import type { Version } from '../src/types'

const ver = (vocal: boolean, raw: Record<string, unknown>): Version => ({
  id: 'v1', n: 1, createdAt: 0, reason: 't', vocal, language: 'ko', concept: normalizeConcept(raw, vocal),
})

describe('extractJson', () => {
  it('handles fences, think blocks, trailing text and commas', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 })
    expect(extractJson('<think>hmm {x}</think> 여기요: {"a":[1,2,],"b":"}"} 끝')).toEqual({ a: [1, 2], b: '}' })
  })
  it('throws on no json', () => expect(() => extractJson('없음')).toThrow())
})

describe('suno package', () => {
  it('vocal: lyrics with meta tags, style within limit', async () => {
    const raw = JSON.parse(await mockComplete({ task: 'concept', system: '', parts: [], json: true, meta: { vocal: true, refs: '비 오는 밤' } }))
    const pkg = buildSunoPackage(ver(true, raw), { styleLimit: 200 })
    expect(pkg.instrumental).toBe(false)
    expect(pkg.style.length).toBeLessThanOrEqual(200)
    expect(pkg.lyrics).toMatch(/^\[Intro: rain ambience, soft keys\]/)
    expect(pkg.lyrics).toContain('[Chorus: big catchy hook]\n비가 와도 괜찮아')
    expect(pkg.title).toBe('비 내리는 정류장')
  })
  it('instrumental: no lyrics, instrumental tags + exclude vocals', async () => {
    const raw = JSON.parse(await mockComplete({ task: 'concept', system: '', parts: [], json: true, meta: { vocal: false } }))
    raw.sections[1].lyrics = 'should be dropped'
    const v = ver(false, raw)
    expect(v.concept.sections.every((s) => s.lyrics === '')).toBe(true)
    const pkg = buildSunoPackage(v, { styleLimit: 1000 })
    expect(pkg.lyrics.startsWith('[Instrumental]')).toBe(true)
    expect(pkg.lyrics).not.toContain('should be dropped')
    expect(pkg.style.startsWith('instrumental, ')).toBe(true)
    expect(pkg.style).toContain('no vocals')
    expect(pkg.style).toMatch(/no autotune, no heavy metal, no edm$/)
    expect(pkg.excluded.every((e) => e.startsWith('no '))).toBe(true)
    expect(pkg.style.match(/no edm/g)?.length).toBe(1)
    expect(pkg.style.toLowerCase().match(/electric piano/g)?.length).toBe(1)
    expect(pkg.style).not.toContain('punchy 808')
    expect(pkg.style).not.toContain('deep bass')
  })
  it('fitTags dedupes and drops overflow', () => {
    const r = fitTags(['pop', 'Pop', 'a'.repeat(10), 'b'.repeat(10)], 16)
    expect(r.text).toBe('pop, aaaaaaaaaa')
    expect(r.dropped).toEqual(['bbbbbbbbbb'])
  })
})

describe('normalizeConcept', () => {
  it('accepts sloppy model output', () => {
    const c = normalizeConcept({ title: 'X', bpm: '120 BPM', mood: 'sad, calm', sections: [{ tag: '[Verse 1]', lyrics: 'a\\nb' }] }, true)
    expect(c.bpm).toBe(120)
    expect(c.mood).toEqual(['sad', 'calm'])
    expect(c.sections[0].tag).toBe('Verse 1')
    expect(c.sections[0].lyrics).toBe('a\nb')
  })
})

describe('lineDiff', () => {
  it('marks changes', () => {
    expect(lineDiff('a\nb\nc', 'a\nx\nc').map((l) => l.kind)).toEqual(['same', 'del', 'add', 'same'])
  })
})

describe('merged styles', () => {
  it('normalizes excludes', () => {
    expect(normalizeExcludes(['No Vocals', 'without autotune', 'EDM', 'no edm', ' no  no Trap ', 'a, b'])).toEqual(['vocals', 'autotune', 'edm', 'trap', 'a', 'b'])
  })
  it('dedupes near duplicates', () => {
    const r = dedupeStyles(['distorted electric guitar', 'overdriven electric guitar', '808 bass', 'punchy 808', 'Synth Pop', 'synth pop', 'electric piano', 'piano'])
    expect(r.kept).toEqual(['distorted electric guitar', '808 bass', 'Synth Pop', 'electric piano', 'piano'])
  })
  it('instrumental leads, no vocals added, vocal tags and excluded positives removed', () => {
    const m = mergeStyles(['electro punk', 'hyperpop', 'female vocal', 'EDM', 'no autotune'], ['edm'], { instrumental: true, limit: 1000 })
    expect(m.text).toBe('instrumental, electro punk, hyperpop, no vocals, edm'.replace(', edm', ', no edm, no autotune'))
  })
  it('truncates positives but keeps no tags', () => {
    const many = Array.from({ length: 80 }, (_, i) => `style${i}`)
    const m = mergeStyles(many, ['autotune', 'edm'], { instrumental: true, limit: 200 })
    expect(m.text.length).toBeLessThanOrEqual(200)
    expect(m.text.endsWith('no vocals, no autotune, no edm')).toBe(true)
    expect(m.text.startsWith('instrumental, style0')).toBe(true)
    expect(m.dropped.length).toBeGreaterThan(0)
  })
  it('vocal song gets no forced no vocals', () => {
    const m = mergeStyles(['ballad', 'soft female vocal'], ['autotune'], { instrumental: false, limit: 1000 })
    expect(m.text).toBe('ballad, soft female vocal, no autotune')
  })
})
