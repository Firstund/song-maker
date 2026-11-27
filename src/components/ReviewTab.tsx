import { useState } from 'react'
import { useApp } from '../ctx'
import { regenerateSection } from '../ai/songAI'
import { uid } from '../lib/id'
import { normalizeExcludes } from '../generators/styles'
import type { Concept, Section, Version } from '../types'
import { useProject } from './projectCtx'
import VocalControls from './VocalControls'

const splitList = (s: string) => s.split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean)

export default function ReviewTab() {
  const { p, view, latest, mutate, run, addVersion, setViewId, go } = useProject()
  const { settings, toast } = useApp()
  const [editHead, setEditHead] = useState(false)

  if (!view)
    return (
      <div className="stack">
        <VocalControls />
        <div className="card">
          아직 컨셉이 없어요. 💬 대화 탭에서 자료를 보내고 “곡 컨셉 만들기”를 눌러 주세요.
          <button className="btn primary" onClick={() => go('chat')}>
            💬 대화로 가기
          </button>
        </div>
      </div>
    )

  const c = view.concept
  const isOld = latest && view.id !== latest.id

  /** view를 바탕으로 수정한 새 버전 저장 */
  async function saveNew(fn: (c: Concept) => void, reason: string) {
    const next = structuredClone(view!.concept)
    fn(next)
    await mutate((d) => void addVersion(d, next, reason, view!.vocal))
    setViewId(null)
    toast('새 버전으로 저장했어요.')
  }

  async function regen(i: number, fb: string) {
    const s = await run(`${c.sections[i].label || c.sections[i].tag} 다시 쓰는 중…`, (sig) =>
      regenerateSection(c, i, fb, view!.vocal, view!.language, settings, sig),
    )
    if (s) await saveNew((n) => void (n.sections[i] = s), `${c.sections[i].label || c.sections[i].tag} 다시 쓰기${fb ? ': ' + fb.slice(0, 20) : ''}`)
  }

  return (
    <div className="stack">
      {isOld ? (
        <div className="notice row wrap between">
          <span>
            예전 버전 <b>v{view.n}</b>을 보는 중이에요. 여기서 고치면 이 버전을 바탕으로 새 버전이 생겨요.
          </span>
          <span className="row">
            <button className="btn small" onClick={() => setViewId(null)}>
              최신 v{latest!.n} 보기
            </button>
            <button
              className="btn small primary"
              onClick={() => saveNew(() => {}, `v${view.n}로 되돌리기`)}
            >
              ↩ 이 버전으로 되돌리기
            </button>
          </span>
        </div>
      ) : (
        <VocalControls />
      )}

      <section className="card stack">
        <div className="row between">
          <span className="badge">
            v{view.n} · {view.vocal ? '🎤 보컬' : '🎹 연주곡'} {view.approved && '· ✅ 승인됨'}
          </span>
          <button className="btn small" onClick={() => setEditHead((x) => !x)}>
            {editHead ? '닫기' : '✏️ 전체 정보 고치기'}
          </button>
        </div>
        {editHead ? (
          <HeadEditor
            c={c}
            vocal={view.vocal}
            onSave={async (n) => {
              setEditHead(false)
              await saveNew((x) => Object.assign(x, n), '곡 정보 직접 수정')
            }}
          />
        ) : (
          <>
            <h2 className="song-title">{c.title}</h2>
            <p>{c.summary}</p>
            <dl className="facts">
              <dt>장르</dt>
              <dd>{[c.genre, ...c.subgenres].filter(Boolean).join(', ')}</dd>
              <dt>템포</dt>
              <dd>{c.bpm} BPM</dd>
              <dt>키</dt>
              <dd>{c.key || '-'}</dd>
              <dt>분위기</dt>
              <dd>{c.mood.join(', ')}</dd>
              <dt>악기</dt>
              <dd>{c.instruments.join(', ')}</dd>
              {view.vocal && (
                <>
                  <dt>보컬</dt>
                  <dd>{c.vocalType || '-'}</dd>
                </>
              )}
              <dt>제외</dt>
              <dd>{(view.vocal ? c.excludeStyles : ['vocals', ...c.excludeStyles.filter((e) => e !== 'vocals')]).map((e) => 'no ' + e).join(', ') || '-'}</dd>
              <dt>감정 흐름</dt>
              <dd>{c.emotionalArc}</dd>
            </dl>
            {c.notes && <p className="ai-note">🤖 {c.notes}</p>}
          </>
        )}
      </section>

      <h3>곡 구조 ({c.sections.length}구간)</h3>
      {c.sections.map((s, i) => (
        <SectionCard
          key={s.id + view.id}
          s={s}
          i={i}
          v={view}
          total={c.sections.length}
          onSave={(ns) => saveNew((n) => void (n.sections[i] = ns), `${s.label || s.tag} 직접 수정`)}
          onRegen={(fb) => regen(i, fb)}
          onMove={(dir) =>
            saveNew((n) => {
              const [x] = n.sections.splice(i, 1)
              n.sections.splice(i + dir, 0, x)
            }, `${s.label || s.tag} 순서 이동`)
          }
          onDelete={() => saveNew((n) => void n.sections.splice(i, 1), `${s.label || s.tag} 삭제`)}
        />
      ))}
      <button
        className="btn"
        onClick={() =>
          saveNew(
            (n) =>
              void n.sections.push({ id: uid('s'), tag: 'Verse', label: '새 구간', mood: '', instruments: '', direction: '', hint: '', lyrics: '' }),
            '구간 추가',
          )
        }
      >
        ＋ 구간 추가
      </button>

      <div className="sticky-actions">
        <button className="btn" onClick={() => go('chat')}>
          💬 전체 수정 요청
        </button>
        <button
          className="btn primary"
          onClick={async () => {
            await mutate((d) => {
              const v = d.versions.find((x) => x.id === view.id)
              if (v) v.approved = true
            })
            go('produce')
          }}
        >
          ✅ 승인하고 Suno로
        </button>
      </div>
      <p className="muted small center">{p.versions.length}개 버전 · 비교/되돌리기는 🕘 기록 탭</p>
    </div>
  )
}

function HeadEditor({ c, vocal, onSave }: { c: Concept; vocal: boolean; onSave: (n: Partial<Concept>) => void }) {
  const [f, setF] = useState({
    title: c.title,
    summary: c.summary,
    genre: c.genre,
    bpm: String(c.bpm),
    key: c.key,
    mood: c.mood.join(', '),
    instruments: c.instruments.join(', '),
    vocalType: c.vocalType,
    styleTags: c.styleTags.join(', '),
    excludeStyles: c.excludeStyles.join(', '),
  })
  const inp = (k: keyof typeof f, label: string, hint?: string) => (
    <label className="field">
      {label}
      {hint && <span className="muted small">{hint}</span>}
      <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )
  return (
    <div className="stack">
      {inp('title', '제목')}
      {inp('summary', '한 줄 컨셉')}
      {inp('genre', '장르 (영어 추천)')}
      <div className="row">
        {inp('bpm', 'BPM')}
        {inp('key', '키')}
      </div>
      {inp('mood', '분위기', '쉼표로 구분')}
      {inp('instruments', '악기', '쉼표로 구분')}
      {vocal && inp('vocalType', '보컬 스타일 (영어)')}
      {inp('styleTags', 'Suno 스타일 태그', '쉼표로 구분, 앞쪽이 더 중요')}
      {inp('excludeStyles', '빼고 싶은 스타일', '쉼표로 구분 · Suno 스타일 끝에 "no ○○"로 붙어요')}
      <button
        className="btn primary"
        onClick={() =>
          onSave({
            title: f.title,
            summary: f.summary,
            genre: f.genre,
            bpm: Number(f.bpm) || c.bpm,
            key: f.key,
            mood: splitList(f.mood),
            instruments: splitList(f.instruments),
            vocalType: vocal ? f.vocalType : '',
            styleTags: splitList(f.styleTags),
            excludeStyles: normalizeExcludes(splitList(f.excludeStyles)),
          })
        }
      >
        새 버전으로 저장
      </button>
    </div>
  )
}

function SectionCard(props: {
  s: Section
  i: number
  v: Version
  total: number
  onSave: (s: Section) => void
  onRegen: (fb: string) => void
  onMove: (dir: -1 | 1) => void
  onDelete: () => void
}) {
  const { s, i, v, total } = props
  const [mode, setMode] = useState<'view' | 'edit' | 'regen'>('view')
  const [f, setF] = useState(s)
  const [fb, setFb] = useState('')
  const area = (k: keyof Section, label: string, rows = 2) => (
    <label className="field">
      {label}
      <textarea rows={rows} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  )
  return (
    <article className="card section-card">
      <div className="row between">
        <div>
          <span className="tag">[{s.tag}]</span> <b>{s.label}</b>
        </div>
        <div className="row tight-gap">
          <button className="btn icon small" disabled={i === 0} onClick={() => props.onMove(-1)} aria-label="위로">
            ↑
          </button>
          <button className="btn icon small" disabled={i === total - 1} onClick={() => props.onMove(1)} aria-label="아래로">
            ↓
          </button>
        </div>
      </div>
      {mode === 'edit' ? (
        <div className="stack">
          <div className="row">
            <label className="field">
              Suno 태그
              <input value={f.tag} onChange={(e) => setF({ ...f, tag: e.target.value })} />
            </label>
            <label className="field">
              이름
              <input value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} />
            </label>
          </div>
          {area('mood', '분위기', 1)}
          {area('instruments', '악기', 1)}
          {area('direction', '연출 방향')}
          <label className="field">
            Suno 힌트 (짧은 영어)
            <input value={f.hint} onChange={(e) => setF({ ...f, hint: e.target.value })} />
          </label>
          {v.vocal && area('lyrics', '가사', 6)}
          <div className="row end">
            <button className="btn ghost" onClick={() => (setF(s), setMode('view'))}>
              취소
            </button>
            <button className="btn primary" onClick={() => props.onSave(f)}>
              저장 (새 버전)
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="sec-meta">
            {s.mood && <span>🎭 {s.mood}</span>}
            {s.instruments && <span>🎹 {s.instruments}</span>}
          </div>
          {s.direction && <p className="small">{s.direction}</p>}
          {s.hint && <p className="muted small">Suno 힌트: {s.hint}</p>}
          {v.vocal && <pre className="lyrics">{s.lyrics || '(가사 없음)'}</pre>}
          {mode === 'regen' ? (
            <div className="stack">
              <textarea rows={2} value={fb} onChange={(e) => setFb(e.target.value)} placeholder="어떻게 바꿀까요? (비워 두면 새로운 느낌으로)" />
              <div className="row end">
                <button className="btn ghost" onClick={() => setMode('view')}>
                  취소
                </button>
                <button className="btn primary" onClick={() => (setMode('view'), props.onRegen(fb))}>
                  🔄 AI로 다시 쓰기
                </button>
              </div>
            </div>
          ) : (
            <div className="row wrap">
              <button className="btn small" onClick={() => (setF(s), setMode('edit'))}>
                ✏️ 직접 고치기
              </button>
              <button className="btn small" onClick={() => setMode('regen')}>
                🔄 이 구간만 다시
              </button>
              <button className="btn small ghost danger" onClick={() => confirm('이 구간을 뺄까요? (새 버전으로 저장돼요)') && props.onDelete()}>
                🗑 빼기
              </button>
            </div>
          )}
        </>
      )}
    </article>
  )
}
