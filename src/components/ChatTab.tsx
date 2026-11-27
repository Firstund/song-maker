import { useEffect, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { generateConcept, reviseConcept } from '../ai/songAI'
import { PROVIDER_INFO } from '../ai'
import { uid } from '../lib/id'
import { fileToAttachment } from '../lib/image'
import type { Attachment, ChatMessage } from '../types'
import { useProject } from './projectCtx'
import VocalControls from './VocalControls'

export default function ChatTab() {
  const { p, mutate, run, latest, addVersion, go, setViewId } = useProject()
  const { settings, toast } = useApp()
  const [text, setText] = useState('')
  const [pending, setPending] = useState<Attachment[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const hasRefs = p.messages.some((m) => m.role === 'user')

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [p.messages.length])

  async function addFiles(files: FileList | null) {
    if (!files) return
    if (!PROVIDER_INFO[settings.provider].images) toast('지금 AI는 이미지를 못 봐요.', 'err')
    const out: Attachment[] = []
    for (const f of Array.from(files)) {
      if (!f.type.startsWith('image/')) continue
      try {
        out.push(await fileToAttachment(f))
      } catch (e) {
        toast((e as Error).message, 'err')
      }
    }
    setPending((x) => [...x, ...out].slice(0, 8))
  }

  async function makeConcept(msgs: ChatMessage[]) {
    const c = await run('자료를 보고 곡 컨셉을 만드는 중…', (sig) => generateConcept(msgs, p.vocal, p.language, settings, sig))
    if (!c) return
    await mutate((d) => {
      const v = addVersion(d, c, 'AI 첫 컨셉')
      d.messages.push({
        id: uid('m'),
        role: 'assistant',
        text: `🎵 v${v.n} 컨셉: 「${c.title}」\n${c.summary}\n\n${c.genre} · ${c.bpm} BPM · ${c.key}\n${c.notes}`,
        attachments: [],
        createdAt: Date.now(),
        versionId: v.id,
      })
      if (!d.name || d.name.startsWith('새 곡')) d.name = c.title
    })
    setViewId(null)
  }

  async function send() {
    const t = text.trim()
    if (!t && !pending.length) return
    const msg: ChatMessage = { id: uid('m'), role: 'user', text: t, attachments: pending, createdAt: Date.now() }
    const d = await mutate((d) => void d.messages.push(msg))
    setText('')
    setPending([])
    if (!latest) return // 컨셉 전: 자료만 모은다
    const r = await run('피드백을 반영해 새 버전을 만드는 중…', (sig) =>
      reviseConcept(latest.concept, t, d.messages, msg.attachments, p.vocal, p.language, settings, undefined, sig),
    )
    if (!r) return
    await mutate((d) => {
      const v = addVersion(d, r.concept, '대화 피드백: ' + t.slice(0, 30))
      d.messages.push({ id: uid('m'), role: 'assistant', text: `✏️ v${v.n}: ${r.changeSummary}${r.concept.notes ? '\n' + r.concept.notes : ''}`, attachments: [], createdAt: Date.now(), versionId: v.id })
    })
    setViewId(null)
  }

  return (
    <div className="stack chat">
      <VocalControls />
      {!p.messages.length && (
        <div className="card intro">
          <h3>어떤 곡을 만들고 싶어요?</h3>
          <p>아래에 자유롭게 보내 주세요. 여러 번 나눠 보내도 돼요.</p>
          <ul>
            <li>📷 사진, 그림, 캐릭터 일러스트, 게임 스크린샷</li>
            <li>✍️ “비 오는 밤 버스 정류장, 쓸쓸하지만 따뜻하게” 같은 설명</li>
            <li>🔗 참고 링크 + 어떤 점이 좋은지 메모 (AI가 링크를 직접 열진 못해요)</li>
          </ul>
          <p className="muted small">다 보냈으면 “곡 컨셉 만들기”를 누르세요.</p>
        </div>
      )}
      <div className="msgs">
        {p.messages.map((m) => (
          <div key={m.id} className={'msg ' + m.role}>
            {m.attachments.length > 0 && (
              <div className="thumbs">
                {m.attachments.map((a) => (
                  <img key={a.id} src={a.dataUrl} alt={a.name} />
                ))}
              </div>
            )}
            {m.text && <div className="bubble">{m.text}</div>}
            {m.versionId && (
              <button
                className="btn small"
                onClick={() => {
                  setViewId(m.versionId!)
                  go('review')
                }}
              >
                📝 이 버전 검토하기
              </button>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      {hasRefs && !latest && (
        <button className="btn primary big" onClick={() => makeConcept(p.messages)}>
          🎵 이 자료로 곡 컨셉 만들기 ({p.vocal ? '보컬 곡' : '연주곡'})
        </button>
      )}

      <div className="composer">
        {pending.length > 0 && (
          <div className="thumbs pending">
            {pending.map((a) => (
              <button key={a.id} className="thumb-x" onClick={() => setPending((x) => x.filter((y) => y.id !== a.id))} aria-label="첨부 빼기">
                <img src={a.dataUrl} alt={a.name} />
                <span>✕</span>
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <button className="btn icon" onClick={() => fileRef.current?.click()} aria-label="이미지 첨부">
            📷
          </button>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => (void addFiles(e.target.files), (e.target.value = ''))} />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={latest ? '고치고 싶은 점을 말해 주세요 (예: 후렴을 더 신나게)' : '설명, 링크, 메모…'}
            rows={2}
          />
          <button className="btn primary" onClick={send} disabled={!text.trim() && !pending.length}>
            보내기
          </button>
        </div>
        {latest && <p className="muted small">보내면 AI가 v{latest.n}을 고쳐서 새 버전을 만들어요.</p>}
      </div>
    </div>
  )
}
