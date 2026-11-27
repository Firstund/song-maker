import type { AIRequest } from './types'

/** 키 없이 화면 흐름을 시험해 보는 모의 AI. 실제 분석은 하지 않는다. */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

function mockConcept(vocal: boolean, refs: string, imageCount: number) {
  const rainy = /비|rain|밤|night/i.test(refs)
  const L = (ko: string) => (vocal ? ko : '')
  return {
    title: rainy ? '비 내리는 정류장' : '노을이 남긴 말',
    summary: `${imageCount ? `이미지 ${imageCount}장과 ` : ''}설명을 바탕으로 잔잔하게 시작해 후렴에서 벅차오르는 곡 (모의 AI)`,
    genre: rainy ? 'lo-fi city pop' : 'cinematic indie pop',
    subgenres: ['dream pop'],
    bpm: rainy ? 84 : 96,
    key: rainy ? 'F# minor' : 'D major',
    mood: rainy ? ['nostalgic', 'rainy night', 'warm'] : ['hopeful', 'golden hour', 'bittersweet'],
    instruments: ['electric piano', 'soft drums', 'warm bass', 'analog synth pad'],
    vocalType: vocal ? 'soft breathy female vocal' : '',
    emotionalArc: '조용한 혼잣말로 시작해 후렴에서 감정이 터지고, 마지막엔 여운을 남기며 끝나요.',
    styleTags: [rainy ? 'lo-fi city pop' : 'cinematic indie pop', 'dreamy', 'electric piano', 'warm bass', 'deep bass', 'Electric Piano', '808 bass', 'punchy 808', vocal ? 'soft female vocal' : 'instrumental', `${rainy ? 84 : 96} bpm`],
    excludeStyles: vocal ? ['No Autotune', 'heavy metal', 'EDM'] : ['without autotune', 'heavy metal', 'EDM', 'no EDM'],
    sections: [
      { tag: 'Intro', label: '인트로', mood: '고요함', instruments: '빗소리 + 전자 피아노', direction: '앰비언스로 공간을 연다', hint: 'rain ambience, soft keys', lyrics: '' },
      { tag: 'Verse 1', label: '1절', mood: '담담함', instruments: '피아노, 가벼운 드럼', direction: '장면 묘사 위주', hint: 'laid-back groove', lyrics: L('젖은 신호등 불빛 아래\n너의 우산 끝을 바라봐\n아무 말도 못 한 채로\n버스는 또 지나가') },
      { tag: 'Pre-Chorus', label: '프리코러스', mood: '설렘이 차오름', instruments: '신스 패드 추가', direction: '점점 쌓아 올리기', hint: 'rising synth pad', lyrics: L('한 걸음만 더 다가가면\n닿을 것 같은데') },
      { tag: 'Chorus', label: '후렴', mood: '벅참', instruments: '풀 밴드', direction: '가장 큰 에너지, 반복 구절', hint: 'big catchy hook', lyrics: L('비가 와도 괜찮아\n오늘 밤은 너와 걸어\n비가 와도 괜찮아\n이 거리 끝까지') },
      { tag: 'Verse 2', label: '2절', mood: '조금 더 솔직함', instruments: '베이스 강조', direction: '1절보다 리듬감 있게', hint: 'groovy bass', lyrics: L('창문에 그린 작은 하트\n흐려지기 전에 말할게') },
      { tag: 'Bridge', label: '브릿지', mood: '잠깐 멈춤', instruments: '피아노 솔로', direction: '악기를 빼고 숨 고르기', hint: 'stripped piano break', lyrics: L('멈춘 시간 속에서\n너만 선명해') },
      { tag: 'Outro', label: '아웃트로', mood: '여운', instruments: '빗소리 + 피아노', direction: '인트로 테마로 돌아가며 페이드아웃', hint: 'fade out, rain', lyrics: L('비가 와도 괜찮아…') },
    ],
    notes: '모의 AI가 만든 예시예요. 실제 분석은 설정에서 Gemini 키나 LM Studio를 연결하면 돼요. 후렴 분위기가 괜찮은지 봐 주세요.',
  }
}

export async function mockComplete(req: AIRequest): Promise<string> {
  await wait(350)
  const m = req.meta ?? {}
  const vocal = Boolean(m.vocal)
  switch (req.task) {
    case 'concept':
      return JSON.stringify(mockConcept(vocal, String(m.refs ?? ''), Number(m.imageCount ?? 0)))
    case 'revise': {
      const c = JSON.parse(JSON.stringify(m.concept ?? mockConcept(vocal, '', 0)))
      const fb = String(m.feedback ?? '')
      if (m.converting === 'to-vocal' || m.converting === 'to-inst') {
        const fresh = mockConcept(m.converting === 'to-vocal', '', 0)
        c.sections = fresh.sections
        c.vocalType = fresh.vocalType
        c.styleTags = fresh.styleTags
        c.excludeStyles = fresh.excludeStyles
      }
      if (/빠르|템포|신나/.test(fb)) c.bpm = (c.bpm || 90) + 20
      c.notes = `피드백("${fb.slice(0, 40)}")을 반영했어요. (모의 AI)`
      const ch = c.sections.find((s: { tag: string }) => /chorus/i.test(s.tag))
      if (ch && vocal) ch.lyrics = ch.lyrics + '\n(수정) 우리 둘만의 노래'
      if (ch) ch.direction = ch.direction + ' · 피드백 반영'
      if (m.converting) return JSON.stringify({ changeSummary: m.converting === 'to-vocal' ? '보컬 곡으로 바꾸고 구간마다 가사를 썼어요. (모의 AI)' : '가사를 빼고 연주곡으로 바꿨어요. (모의 AI)', concept: { ...c, notes: '전환했어요. (모의 AI)' } })
      return JSON.stringify({ changeSummary: `"${fb.slice(0, 30)}" 요청에 맞춰 후렴 연출${/빠르|템포|신나/.test(fb) ? '과 템포' : ''}를 바꿨어요. (모의 AI)`, concept: c })
    }
    case 'section': {
      const s = { ...(m.section as Record<string, string>) }
      s.direction = (s.direction ?? '') + ' (다시 씀)'
      if (vocal) s.lyrics = '새로 쓴 가사 첫 줄\n새로 쓴 가사 둘째 줄\n' + String(m.feedback ?? '')
      return JSON.stringify(s)
    }
    case 'take-feedback':
      return JSON.stringify({
        summary: '전체적인 분위기는 컨셉과 잘 맞아요. 후렴의 힘을 조금 더 키우면 좋겠어요. (모의 AI)',
        good: ['인트로 분위기가 이미지와 잘 어울려요', '템포가 안정적이에요'],
        improve: ['후렴 직전에 빌드업을 더 길게', '스타일에 "punchy drums"를 추가', String(m.comment ?? '') ? `요청: ${String(m.comment).slice(0, 40)}` : '브릿지를 조금 짧게'],
        nextStyleIdea: 'punchy drums, wide stereo, emotional build-up',
      })
    default:
      return '{"ok":true}'
  }
}
