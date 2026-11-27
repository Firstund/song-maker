import { useApp } from '../ctx'
import { reviseConcept } from '../ai/songAI'
import { uid } from '../lib/id'
import { LANG_LABEL, type LyricLang } from '../types'
import { useProject } from './projectCtx'

/** 보컬 있음/없음 + 가사 언어 (곡마다) */
export default function VocalControls() {
  const { p, mutate, latest, run, addVersion, setViewId } = useProject()
  const { settings, toast } = useApp()
  const mismatch = latest && latest.vocal !== p.vocal

  async function convert() {
    if (!latest) return
    const to = p.vocal ? 'to-vocal' : 'to-inst'
    const r = await run(p.vocal ? '가사를 쓰는 중…' : '연주곡으로 바꾸는 중…', (sig) =>
      reviseConcept(latest.concept, '', p.messages, [], p.vocal, p.language, settings, to, sig),
    )
    if (!r) return
    await mutate((d) => {
      const v = addVersion(d, r.concept, p.vocal ? '보컬 곡으로 전환' : '연주곡으로 전환', p.vocal)
      d.messages.push({ id: uid('m'), role: 'assistant', text: `v${v.n}: ${r.changeSummary}`, attachments: [], createdAt: Date.now(), versionId: v.id })
    })
    setViewId(null)
    toast('새 버전을 만들었어요.')
  }

  return (
    <div className="card stack tight">
      <div className="row wrap">
        <div className="seg" role="group" aria-label="보컬">
          <button className={!p.vocal ? 'on' : ''} onClick={() => void mutate((d) => void (d.vocal = false))}>
            🎹 보컬 없음 (연주곡)
          </button>
          <button className={p.vocal ? 'on' : ''} onClick={() => void mutate((d) => void (d.vocal = true))}>
            🎤 보컬 있음
          </button>
        </div>
        {p.vocal && (
          <label className="row small">
            가사 언어
            <select value={p.language} onChange={(e) => void mutate((d) => void (d.language = e.target.value as LyricLang))}>
              {Object.entries(LANG_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {mismatch && (
        <div className="notice row wrap between">
          <span>
            지금 버전(v{latest!.n})은 {latest!.vocal ? '보컬 곡' : '연주곡'}이에요. {p.vocal ? '가사를 새로 쓸까요?' : '연주곡으로 바꿀까요?'}
          </span>
          <button className="btn small primary" onClick={convert}>
            {p.vocal ? '🎤 AI로 가사 쓰기' : '🎹 연주곡 버전 만들기'}
          </button>
        </div>
      )}
    </div>
  )
}
