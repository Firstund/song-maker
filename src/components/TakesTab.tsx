import { useEffect, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { reviseConcept, takeFeedback } from '../ai/songAI'
import { PROVIDER_INFO } from '../ai'
import { buildSunoPackage } from '../generators/suno'
import { analyzeAudio, blobToBase64, fmtTime } from '../lib/audio'
import { uid } from '../lib/id'
import { deleteAudio, getAudio, putAudio } from '../storage/db'
import type { Take } from '../types'
import { useProject } from './projectCtx'
import Waveform from './Waveform'
import { downloadBlob } from './util'

const MAX_AUDIO_FOR_AI = 15 * 1024 * 1024

export default function TakesTab() {
  const { p, latest, view, mutate, run, go, addVersion, setViewId } = useProject()
  const { settings, toast } = useApp()
  const fileRef = useRef<HTMLInputElement>(null)
  const [forVersion, setForVersion] = useState<string>(view?.id ?? latest?.id ?? '')

  if (!latest)
    return (
      <div className="card">
        먼저 컨셉을 만들고 Suno로 곡을 만든 다음 여기에 올려 주세요.
        <button className="btn primary" onClick={() => go('chat')}>
          💬 대화로 가기
        </button>
      </div>
    )

  async function upload(f: File) {
    if (!/^audio\//.test(f.type) && !/\.(mp3|wav|m4a|ogg|flac)$/i.test(f.name)) return toast('음원 파일(mp3, wav 등)을 골라 주세요.', 'err')
    const info = await run('음원을 읽는 중…', () => analyzeAudio(f))
    if (!info) return
    const t: Take = {
      id: uid('t'),
      versionId: forVersion || latest!.id,
      name: f.name,
      mime: f.type || 'audio/mpeg',
      size: f.size,
      duration: info.duration,
      peaks: info.peaks,
      stats: info.stats,
      comment: '',
      createdAt: Date.now(),
    }
    await putAudio(t.id, f)
    await mutate((d) => void d.takes.push(t))
    toast('올렸어요. 들어 보고 감상을 적어 주세요.')
  }

  const takes = [...p.takes].reverse()

  return (
    <div className="stack">
      {p.final && (
        <div className="card final-banner">
          🏁 <b>완성!</b> v{p.versions.find((v) => v.id === p.final!.versionId)?.n}
          {p.final.takeId && ' · ' + (p.takes.find((t) => t.id === p.final!.takeId)?.name ?? '')}
          <button className="btn small ghost" onClick={() => void mutate((d) => void delete d.final)}>
            완성 취소
          </button>
        </div>
      )}
      <div className="card stack tight">
        <label className="field">
          어느 버전으로 만든 음원인가요?
          <select value={forVersion} onChange={(e) => setForVersion(e.target.value)}>
            {[...p.versions].reverse().map((v) => (
              <option key={v.id} value={v.id}>
                v{v.n} {v.approved ? '✅' : ''} · {v.concept.title}
              </option>
            ))}
          </select>
        </label>
        <button className="btn primary big" onClick={() => fileRef.current?.click()}>
          ⬆ 음원 올리기 (mp3 / wav)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void upload(f)
            e.target.value = ''
          }}
        />
      </div>
      {!takes.length && <p className="muted center">아직 올린 음원이 없어요.</p>}
      {takes.map((t) => (
        <TakeCard
          key={t.id}
          t={t}
          onComment={(c) => void mutate((d) => void (d.takes.find((x) => x.id === t.id)!.comment = c))}
          onFeedback={async (listen, comment) => {
            if (comment !== t.comment) await mutate((d) => void (d.takes.find((x) => x.id === t.id)!.comment = comment))
            const v = p.versions.find((x) => x.id === t.versionId) ?? latest!
            const style = buildSunoPackage(v, { styleLimit: settings.sunoStyleLimit }).style
            let audio: { mime: string; base64: string } | null = null
            if (listen) {
              const b = await getAudio(t.id)
              if (b && b.size <= MAX_AUDIO_FOR_AI) audio = { mime: t.mime || 'audio/mpeg', base64: await blobToBase64(b) }
              else toast('파일이 커서(15MB 초과) 음원 없이 감상만 보낼게요.', 'err')
            }
            const info = `길이 ${fmtTime(t.duration)}, 평균 음량 ${t.stats.rmsDb} dBFS, 최대 ${t.stats.peakDb} dBFS`
            const fb = await run('AI가 피드백을 쓰는 중…', (sig) => takeFeedback(v.concept, style, comment, info, audio, settings, sig))
            if (fb) await mutate((d) => void (d.takes.find((x) => x.id === t.id)!.feedback = fb))
          }}
          onNextVersion={async (comment) => {
            if (comment !== t.comment) await mutate((d) => void (d.takes.find((x) => x.id === t.id)!.comment = comment))
            const v = p.versions.find((x) => x.id === t.versionId) ?? latest!
            const fbText = [
              comment && `내 감상: ${comment}`,
              t.feedback && `AI 제안: ${t.feedback.improve.join(' / ')}`,
              t.feedback?.nextStyleIdea && `스타일 아이디어: ${t.feedback.nextStyleIdea}`,
            ]
              .filter(Boolean)
              .join('\n')
            if (!fbText) return toast('먼저 감상을 적거나 AI 피드백을 받아 주세요.', 'err')
            const r = await run('피드백으로 다음 버전을 만드는 중…', (sig) =>
              reviseConcept(v.concept, fbText, p.messages, [], v.vocal, v.language, settings, undefined, sig),
            )
            if (!r) return
            await mutate((d) => {
              const nv = addVersion(d, r.concept, `음원 피드백 반영 (v${v.n} 음원)`, v.vocal)
              d.messages.push({ id: uid('m'), role: 'user', text: fbText, attachments: [], createdAt: Date.now() })
              d.messages.push({ id: uid('m'), role: 'assistant', text: `🔁 v${nv.n}: ${r.changeSummary}`, attachments: [], createdAt: Date.now(), versionId: nv.id })
            })
            setViewId(null)
            toast('새 버전을 만들었어요. 검토 탭에서 확인해 주세요.')
            go('review')
          }}
          onFinal={() =>
            void mutate((d) => {
              d.final = { versionId: t.versionId, takeId: t.id, at: Date.now() }
            }).then(() => toast('🏁 완성으로 표시했어요!'))
          }
          onDelete={async () => {
            if (!confirm('이 음원을 지울까요?')) return
            await deleteAudio(t.id)
            await mutate((d) => {
              d.takes = d.takes.filter((x) => x.id !== t.id)
              if (d.final?.takeId === t.id) delete d.final
            })
          }}
          versionN={p.versions.find((v) => v.id === t.versionId)?.n}
          isFinal={p.final?.takeId === t.id}
          canListen={PROVIDER_INFO[settings.provider].audio}
        />
      ))}
    </div>
  )
}

function TakeCard(props: {
  t: Take
  versionN?: number
  isFinal: boolean
  canListen: boolean
  onComment: (c: string) => void
  onFeedback: (listen: boolean, comment: string) => void
  onNextVersion: (comment: string) => void
  onFinal: () => void
  onDelete: () => void
}) {
  const { t } = props
  const [url, setUrl] = useState<string>()
  const [prog, setProg] = useState(0)
  const [comment, setComment] = useState(t.comment)
  const [listen, setListen] = useState(true)
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    let u: string | undefined
    getAudio(t.id).then((b) => {
      if (b) setUrl((u = URL.createObjectURL(b)))
    })
    return () => {
      if (u) URL.revokeObjectURL(u)
    }
  }, [t.id])

  return (
    <article className={'card stack take ' + (props.isFinal ? 'final' : '')}>
      <div className="row between">
        <b className="ellipsis">
          {props.isFinal && '🏁 '}
          {t.name}
        </b>
        <span className="badge">v{props.versionN ?? '?'}</span>
      </div>
      <div className="muted small">
        {fmtTime(t.duration)} · {(t.size / 1024 / 1024).toFixed(1)}MB · 평균 {t.stats.rmsDb} dB · 최대 {t.stats.peakDb} dB
      </div>
      <div
        className="wave-wrap"
        onClick={(e) => {
          const a = audioRef.current
          if (!a || !t.duration) return
          const r = e.currentTarget.getBoundingClientRect()
          a.currentTime = ((e.clientX - r.left) / r.width) * t.duration
        }}
      >
        <Waveform peaks={t.peaks} progress={prog} />
      </div>
      {url && <audio ref={audioRef} controls src={url} onTimeUpdate={(e) => setProg(e.currentTarget.currentTime / (t.duration || 1))} />}
      <label className="field">
        들어 본 감상
        <textarea
          rows={2}
          value={comment}
          placeholder="예: 인트로는 좋은데 후렴이 약해요, 드럼이 너무 커요"
          onChange={(e) => setComment(e.target.value)}
          onBlur={() => comment !== t.comment && props.onComment(comment)}
        />
      </label>
      {props.canListen && (
        <label className="row small">
          <input type="checkbox" checked={listen} onChange={(e) => setListen(e.target.checked)} /> AI가 음원을 직접 듣기 (Gemini, 15MB 이하)
        </label>
      )}
      <div className="row wrap">
        <button
          className="btn"
          onClick={() => props.onFeedback(props.canListen && listen, comment)}
        >
          🤖 AI 피드백 받기
        </button>
        <button className="btn primary" onClick={() => props.onNextVersion(comment)}>
          🔁 다음 버전 만들기
        </button>
      </div>
      {t.feedback && (
        <div className="ai-note stack tight">
          <div>🤖 {t.feedback.summary}</div>
          {t.feedback.good.length > 0 && (
            <div>
              <b>좋은 점</b>
              <ul>
                {t.feedback.good.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </div>
          )}
          {t.feedback.improve.length > 0 && (
            <div>
              <b>바꿀 점</b>
              <ul>
                {t.feedback.improve.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </div>
          )}
          {t.feedback.nextStyleIdea && <div className="small">다음 스타일 아이디어: {t.feedback.nextStyleIdea}</div>}
        </div>
      )}
      <div className="row wrap">
        <button className="btn small ok" onClick={props.onFinal} disabled={props.isFinal}>
          🏁 이 곡으로 완성
        </button>
        <button
          className="btn small"
          onClick={async () => {
            const b = await getAudio(t.id)
            if (b) downloadBlob(b, t.name)
          }}
        >
          ⬇ 저장
        </button>
        <button className="btn small ghost danger" onClick={props.onDelete}>
          🗑 지우기
        </button>
      </div>
    </article>
  )
}
