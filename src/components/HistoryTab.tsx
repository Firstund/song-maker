import { useState } from 'react'
import { useApp } from '../ctx'
import { lineDiff } from '../lib/diff'
import { deleteProject, exportProjects } from '../storage/db'
import type { Concept, Version } from '../types'
import { useProject } from './projectCtx'
import { downloadBlob } from './util'

const fields: { k: keyof Concept; label: string }[] = [
  { k: 'title', label: '제목' },
  { k: 'genre', label: '장르' },
  { k: 'bpm', label: 'BPM' },
  { k: 'key', label: '키' },
  { k: 'mood', label: '분위기' },
  { k: 'instruments', label: '악기' },
  { k: 'vocalType', label: '보컬' },
  { k: 'styleTags', label: '스타일 태그' },
  { k: 'excludeStyles', label: '제외(no)' },
  { k: 'emotionalArc', label: '감정 흐름' },
]
const show = (v: unknown) => (Array.isArray(v) ? v.join(', ') : String(v ?? ''))

function sectionText(c: Concept) {
  return c.sections
    .map((s) => [`[${s.tag}] ${s.label}`, s.mood && `분위기: ${s.mood}`, s.instruments && `악기: ${s.instruments}`, s.direction && `연출: ${s.direction}`, s.lyrics].filter(Boolean).join('\n'))
    .join('\n\n')
}

export default function HistoryTab() {
  const { p, latest, mutate, addVersion, setViewId, go } = useProject()
  const { toast } = useApp()
  const vs = [...p.versions].reverse()
  const [a, setA] = useState(vs[1]?.id ?? vs[0]?.id ?? '')
  const [b, setB] = useState(vs[0]?.id ?? '')
  const va = p.versions.find((v) => v.id === a)
  const vb = p.versions.find((v) => v.id === b)

  async function revert(v: Version) {
    await mutate((d) => void addVersion(d, structuredClone(v.concept), `v${v.n}로 되돌리기`, v.vocal))
    setViewId(null)
    toast(`v${v.n} 내용을 새 버전으로 복원했어요.`)
  }

  return (
    <div className="stack">
      <h3>버전 기록</h3>
      {!vs.length && <p className="muted">아직 버전이 없어요.</p>}
      {vs.map((v) => (
        <div key={v.id} className="card row between wrap">
          <div>
            <b>v{v.n}</b> {v.approved && '✅'} {p.final?.versionId === v.id && '🏁'} {v.id === latest?.id && <span className="badge">최신</span>}
            <div className="small">{v.reason}</div>
            <div className="muted small">
              {v.concept.title} · {v.vocal ? '🎤' : '🎹'} · 음원 {p.takes.filter((t) => t.versionId === v.id).length}개 ·{' '}
              {new Date(v.createdAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
            </div>
          </div>
          <div className="row">
            <button className="btn small" onClick={() => (setViewId(v.id), go('review'))}>
              보기
            </button>
            {v.id !== latest?.id && (
              <button className="btn small" onClick={() => revert(v)}>
                ↩ 되돌리기
              </button>
            )}
          </div>
        </div>
      ))}

      {vs.length > 1 && (
        <section className="card stack">
          <h3>두 버전 비교</h3>
          <div className="row">
            <select value={a} onChange={(e) => setA(e.target.value)} aria-label="이전 버전">
              {vs.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.n}
                </option>
              ))}
            </select>
            <span>→</span>
            <select value={b} onChange={(e) => setB(e.target.value)} aria-label="비교할 버전">
              {vs.map((v) => (
                <option key={v.id} value={v.id}>
                  v{v.n}
                </option>
              ))}
            </select>
          </div>
          {va && vb && (
            <>
              <table className="cmp">
                <tbody>
                  {fields
                    .filter((f) => show(va.concept[f.k]) !== show(vb.concept[f.k]))
                    .map((f) => (
                      <tr key={f.k}>
                        <th>{f.label}</th>
                        <td className="del">{show(va.concept[f.k])}</td>
                        <td className="add">{show(vb.concept[f.k])}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
              <pre className="diff">
                {lineDiff(sectionText(va.concept), sectionText(vb.concept)).map((l, i) => (
                  <div key={i} className={l.kind}>
                    {l.kind === 'add' ? '+ ' : l.kind === 'del' ? '- ' : '  '}
                    {l.text}
                  </div>
                ))}
              </pre>
            </>
          )}
        </section>
      )}

      <section className="card stack">
        <h3>이 곡 파일로 저장</h3>
        <div className="row wrap">
          <button className="btn" onClick={async () => downloadBlob(await exportProjects([p], true), `${p.name || 'song'}.songmaker.json`)}>
            ⬇ 음원 포함 내보내기
          </button>
          <button className="btn" onClick={async () => downloadBlob(await exportProjects([p], false), `${p.name || 'song'}.light.songmaker.json`)}>
            ⬇ 가볍게 (음원 빼고)
          </button>
        </div>
        <button
          className="btn ghost danger"
          onClick={async () => {
            if (!confirm('이 곡을 완전히 지울까요? 되돌릴 수 없어요.')) return
            await deleteProject(p)
            location.hash = '#/'
          }}
        >
          🗑 이 곡 지우기
        </button>
      </section>
    </div>
  )
}
