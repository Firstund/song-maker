import { useEffect, useState } from 'react'
import { normalizeExcludes } from '../generators/styles'
import { useApp } from '../ctx'
import { BACKENDS } from '../generators'
import { SUNO_CREATE_URL, SUNO_LIMITS } from '../generators/suno'
import CopyField from './CopyField'
import { useProject } from './projectCtx'

export default function ProduceTab() {
  const { p, view, latest, go, setViewId, mutate, addVersion } = useProject()
  const { settings, toast } = useApp()
  const [backendId, setBackendId] = useState('suno')
  const backend = BACKENDS.find((b) => b.id === backendId)!
  const [excl, setExcl] = useState('')
  useEffect(() => setExcl(view?.concept.excludeStyles.join(', ') ?? ''), [view?.id])

  if (!view || !latest)
    return (
      <div className="card">
        먼저 💬 대화에서 컨셉을 만들고 📝 검토에서 승인해 주세요.
        <button className="btn primary" onClick={() => go('chat')}>
          💬 대화로 가기
        </button>
      </div>
    )

  const pkg = backend.buildPackage(view, { styleLimit: settings.sunoStyleLimit })
  const approved = p.versions.filter((v) => v.approved)

  return (
    <div className="stack">
      <div className="card stack tight">
        <label className="field">
          어느 버전으로 만들까요?
          <select value={view.id} onChange={(e) => setViewId(e.target.value === latest.id ? null : e.target.value)}>
            {[...p.versions].reverse().map((v) => (
              <option key={v.id} value={v.id}>
                v{v.n} {v.approved ? '✅' : ''} · {v.concept.title} · {v.reason}
              </option>
            ))}
          </select>
        </label>
        {!view.approved && (
          <p className="notice small">
            이 버전은 아직 승인 전이에요. 📝 검토 탭에서 확인 후 승인하면 좋아요.{approved.length ? ` (승인된 버전: ${approved.map((v) => 'v' + v.n).join(', ')})` : ''}
          </p>
        )}
        <div className="seg" role="group" aria-label="생성기">
          {BACKENDS.map((b) => (
            <button key={b.id} className={backendId === b.id ? 'on' : ''} onClick={() => setBackendId(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {backend.automatic ? (
        <div className="card stack">
          <h3>내 PC 음악 AI (준비 중)</h3>
          <p className="small">
            나중에 PC에서 ACE-Step 같은 음악 AI 서버를 켜 두면, 여기서 버튼 한 번으로 바로 곡을 만들 수 있게 할 예정이에요. 지금은 Suno를
            써 주세요.
          </p>
          <button
            className="btn"
            onClick={() =>
              backend.generate!(pkg, { endpoint: settings.localGenUrl }).catch((e: Error) => toast(e.message, 'err'))
            }
          >
            ▶ 로컬로 만들기 (준비 중)
          </button>
        </div>
      ) : (
        <>
          <ol className="card steps">
            <li>
              아래 버튼으로 Suno 만들기 화면을 열어요.{' '}
              <a className="btn small primary" href={SUNO_CREATE_URL} target="_blank" rel="noreferrer">
                🎵 suno.com/create 열기
              </a>
            </li>
            <li>
              <b>Advanced</b>(예전 이름 Custom) 모드를 켜요.
            </li>
            <li>
              {pkg.instrumental ? (
                <>
                  <b>Instrumental</b> 스위치를 <b>켜고</b>, Styles·제목을 붙여넣어요. (구조까지 지정하고 싶으면 Instrumental을 끄고 아래 “구조
                  태그”를 가사 칸에 넣어도 돼요. 가끔 목소리가 섞일 수 있어요.)
                </>
              ) : (
                <>Styles, 가사, 제목을 각각 붙여넣어요.</>
              )}
            </li>
            <li>빼고 싶은 소리는 Styles 끝에 “no ○○”로 이미 들어 있어요. 따로 넣을 칸은 없어요.</li>
            <li>Create를 누르고, 마음에 드는 결과를 내려받아(⋮ → Download → MP3) 🎧 음원 탭에 올려요.</li>
          </ol>

          {pkg.warnings.map((w) => (
            <p key={w} className="notice small">
              ⚠️ {w}
            </p>
          ))}

          <CopyField label="Styles" value={pkg.style} limit={settings.sunoStyleLimit} rows={Math.min(12, Math.ceil(pkg.style.length / 30) + 1)} help="Styles 칸 · 일반 스타일 + 빼고 싶은 것(no ○○)을 한 줄로 합쳤어요" />
          <div className="card stack tight">
            <label className="field">
              빼고 싶은 소리 (Styles 끝에 “no ○○”로 붙어요)
              <input value={excl} onChange={(e) => setExcl(e.target.value)} placeholder="예: autotune, edm, heavy metal" />
            </label>
            <div className="muted small">
              지금 들어간 것: {pkg.excluded.join(', ') || '없음'}
              {pkg.instrumental && ' · 연주곡이라 no vocals는 자동으로 들어가요'}
              {pkg.deduped.length > 0 && ` · 겹쳐서 뺀 태그: ${[...new Set(pkg.deduped.map((d) => d.toLowerCase()))].join(', ')}`}
            </div>
            {normalizeExcludes(excl.split(',')).join(', ') !== view.concept.excludeStyles.join(', ') && (
              <button
                className="btn small primary"
                onClick={async () => {
                  const next = structuredClone(view.concept)
                  next.excludeStyles = normalizeExcludes(excl.split(','))
                  await mutate((d) => {
                    const nv = addVersion(d, next, '제외 스타일 수정', view.vocal)
                    nv.approved = view.approved
                  })
                  setViewId(null)
                  toast('새 버전으로 저장했어요.')
                }}
              >
                제외 목록 저장 (새 버전)
              </button>
            )}
          </div>
          <CopyField
            label={pkg.instrumental ? '구조 태그' : '가사'}
            value={pkg.lyrics}
            limit={SUNO_LIMITS.lyrics}
            rows={10}
            help={pkg.instrumental ? '연주곡: 구간별 연출 태그 (선택)' : 'Lyrics 칸 · [Verse] 같은 태그 포함'}
          />
          <CopyField label="제목" value={pkg.title} limit={SUNO_LIMITS.title} rows={1} />

          <button className="btn primary big" onClick={() => go('takes')}>
            🎧 만든 음원 올리러 가기
          </button>
        </>
      )}
    </div>
  )
}
