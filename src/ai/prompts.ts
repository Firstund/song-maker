import { LANG_LABEL, type Concept, type LyricLang } from '../types'

const SCHEMA = `{
  "title": "곡 제목 (가사 언어에 맞게)",
  "summary": "한 줄 컨셉 (한국어)",
  "genre": "main genre in English, e.g. lo-fi hip hop",
  "subgenres": ["english"],
  "bpm": 90,
  "key": "A minor",
  "mood": ["english mood words"],
  "instruments": ["english instrument names"],
  "vocalType": "보컬이면 english vocal description (e.g. soft breathy female vocal), 연주곡이면 \\"\\"",
  "emotionalArc": "곡 전체 감정 흐름 (한국어, 1~2문장)",
  "styleTags": ["short english tags for Suno style box, most important first, 6-12 tags, no duplicates or near-duplicates"],
  "excludeStyles": ["english sounds/styles to AVOID, written WITHOUT the word no (e.g. \"autotune\", \"edm\"), 2-6 items"],
  "sections": [
    {
      "tag": "Intro | Verse 1 | Pre-Chorus | Chorus | Verse 2 | Bridge | Final Chorus | Outro | Interlude | Drop | Build-up ...",
      "label": "한국어 이름 (예: 1절)",
      "mood": "이 구간 분위기 (한국어)",
      "instruments": "이 구간 악기 (한국어)",
      "direction": "이 구간 연출/전개 방향 (한국어)",
      "hint": "short english hint for a Suno meta tag, max 6 words",
      "lyrics": "보컬 곡이면 가사 (줄바꿈 \\n), 연주곡이면 \\"\\""
    }
  ],
  "notes": "사용자에게 하는 짧은 설명/질문 (한국어, 2~4문장)"
}`

export function baseSystem(vocal: boolean, lang: LyricLang): string {
  return [
    '너는 작곡가·작사가·음악 프로듀서다. 사용자가 보낸 사진/그림/설명/링크 메모를 보고 곡을 함께 만든다.',
    '사용자는 한국인이고 개발자가 아니다. 설명(notes, summary, direction 등)은 쉬운 한국어로 쓴다.',
    'Suno 같은 음악 생성 AI에 넣을 것이므로 genre, mood, instruments, styleTags, hint 는 짧은 영어로 쓴다.',
    '실존 아티스트 이름이나 기존 곡 가사는 쓰지 않는다 (Suno가 거부함). 대신 스타일을 묘사한다.',
    vocal
      ? `이 곡은 보컬 곡이다. 가사 언어: ${LANG_LABEL[lang]}. 각 section의 lyrics를 채운다. 후렴은 기억에 남는 반복 구절을 넣고, 1절/2절은 이미지·설명 속 구체적인 장면을 쓴다. 한 줄은 너무 길지 않게.`
      : '이 곡은 연주곡(보컬 없음)이다. lyrics는 모두 빈 문자열 "" 로 두고, 대신 section마다 mood/instruments/direction/hint를 구체적으로 쓴다. styleTags에 "instrumental"을 넣고 vocalType은 "" 로 둔다.',
    'Suno 스타일 칸은 styleTags와 excludeStyles를 "tag, tag, ..., no x, no y" 한 줄로 합쳐 쓰고 1000자 제한이 있다. styleTags는 짧고 겹치지 않게 쓴다: 같은 악기를 꾸밈말만 바꿔 두 번 쓰지 말 것 (예: "distorted electric guitar"와 "overdriven electric guitar" 중 하나만, "808 bass"와 "punchy 808" 중 하나만). genre/mood/instruments에 이미 있는 말을 styleTags에 똑같이 반복하지 말 것. styleTags에는 "no ..." 태그를 넣지 말고, 빼고 싶은 것은 excludeStyles에만 쓴다.',
    '곡 구조는 보통 4~9개 section. 전체 길이는 2~4분을 목표로 한다.',
    '반드시 아래 JSON 형식 하나만 출력한다. 다른 말, 마크다운, 코드펜스 금지.',
    SCHEMA,
  ].join('\n')
}

export function conceptUser(refText: string, imageCount: number): string {
  return [
    '아래는 사용자가 원하는 곡에 대한 참고 자료다.',
    imageCount ? `첨부 이미지 ${imageCount}장: 색감, 장소, 시간대, 계절, 인물의 감정, 분위기를 읽어 곡에 반영해라.` : '',
    '링크는 직접 열 수 없으니 링크 주소/메모에 적힌 내용만 참고해라.',
    '--- 참고 자료 ---',
    refText || '(텍스트 설명 없음)',
    '--- 끝 ---',
    '이 자료로 곡의 전체 컨셉과 구조를 제안해라.',
  ].join('\n')
}

export function reviseUser(c: Concept, feedback: string, refText: string, converting?: 'to-vocal' | 'to-inst'): string {
  return [
    '현재 곡 버전(JSON):',
    JSON.stringify(c),
    refText ? '--- 처음 참고 자료 요약 ---\n' + refText : '',
    converting === 'to-vocal' ? '사용자가 이 곡을 보컬 곡으로 바꾸고 싶어한다. 구조와 분위기는 유지하고 모든 section에 가사를 새로 써라.' : '',
    converting === 'to-inst' ? '사용자가 이 곡을 연주곡으로 바꾸고 싶어한다. 가사를 모두 지우고 section별 연주 방향을 더 구체적으로 써라.' : '',
    '--- 사용자 피드백 ---',
    feedback || '(별도 피드백 없음)',
    '--- 끝 ---',
    '피드백을 반영해 곡 전체를 수정해라. 요청하지 않은 부분은 최대한 유지한다.',
    '출력 형식: {"changeSummary": "무엇을 바꿨는지 한국어 1~3문장", "concept": <위 형식의 곡 JSON 전체>}',
  ].join('\n')
}

export function sectionUser(c: Concept, sectionIndex: number, feedback: string): string {
  const s = c.sections[sectionIndex]
  return [
    '현재 곡 버전(JSON):',
    JSON.stringify(c),
    `이 중 ${sectionIndex + 1}번째 section "${s.tag}" (${s.label}) 하나만 다시 써라. 다른 section과 자연스럽게 이어져야 한다.`,
    '--- 사용자 요청 ---',
    feedback || '다른 느낌으로 새로 써 줘.',
    '--- 끝 ---',
    '출력 형식: section 객체 하나만 {"tag":..., "label":..., "mood":..., "instruments":..., "direction":..., "hint":..., "lyrics":...}',
  ].join('\n')
}

export function takeSystem(): string {
  return [
    '너는 음악 프로듀서다. 사용자가 Suno 등으로 만든 음원을 듣고 남긴 감상과, 그 곡을 만들 때 쓴 컨셉/가사/스타일을 보고 다음 버전을 위한 피드백을 준다.',
    '음원 파일이 같이 오면 직접 듣고 평가한다. 안 오면 사용자의 감상과 숫자 정보(길이, 음량)만으로 판단한다.',
    '쉬운 한국어로 쓴다. 출력은 JSON 하나만:',
    '{"summary": "한두 문장 총평", "good": ["좋았던 점"], "improve": ["다음 버전에서 바꿀 점 (구체적으로: 스타일 태그, 가사, 구조, 템포 등)"], "nextStyleIdea": "다음 버전 Suno 스타일에 넣을 영어 태그 몇 개"}',
  ].join('\n')
}

export function takeUser(c: Concept, stylePrompt: string, comment: string, info: string, withAudio: boolean): string {
  return [
    '만들 때 쓴 곡 컨셉(JSON):',
    JSON.stringify(c),
    'Suno 스타일 프롬프트: ' + stylePrompt,
    '음원 정보: ' + info,
    withAudio ? '음원 파일이 첨부되어 있다.' : '음원 파일은 첨부되지 않았다.',
    '--- 사용자 감상 ---',
    comment || '(감상 없음. 전반적인 개선점을 제안해 줘)',
  ].join('\n')
}
