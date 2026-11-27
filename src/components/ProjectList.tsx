import { useEffect, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { uid } from '../lib/id'
import { exportProjects, importProjects, listProjects, saveProject } from '../storage/db'
import type { Project } from '../types'
import { downloadBlob } from './util'

export default function ProjectList() {
  const { toast, settings, openSettings } = useApp()
  const [items, setItems] = useState<Project[] | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const reload = () => listProjects().then((ps) => setItems(ps.sort((a, b) => b.updatedAt - a.updatedAt)))
  useEffect(() => {
    void reload()
  }, [])

  async function create() {
    const now = Date.now()
    const p: Project = {
      id: uid('p'),
      name: '새 곡 ' + new Date().toLocaleDateString('ko-KR'),
      createdAt: now,
      updatedAt: now,
      vocal: false,
      language: 'ko',
      messages: [],
      versions: [],
      takes: [],
    }
    await saveProject(p)
    location.hash = `#/p/${p.id}/chat`
  }

  async function onImport(f: File) {
    try {
      const n = await importProjects(await f.text())
      toast(`곡 ${n}개를 가져왔어요.`)
      void reload()
    } catch (e) {
      toast((e as Error).message, 'err')
    }
  }

  const noKey = settings.provider === 'gemini' && !settings.geminiKey

  return (
    <div className="stack">
      <section className="hero card">
        <h1>사진 한 장에서 곡 하나까지</h1>
        <p>
          원하는 곡의 사진·그림·설명을 보내면 AI가 분위기와 구조(가사는 선택)를 제안해요. 검수하고 고친 다음 Suno에 붙여넣어
          곡을 만들고, 나온 음원을 다시 올려 피드백을 받으며 완성해요.
        </p>
        <ol className="flow">
          <li>💬 자료 보내기</li>
          <li>📝 컨셉·가사 검수</li>
          <li>🎛 Suno 패키지 복사</li>
          <li>🎧 음원 올리고 피드백</li>
          <li>🔁 반복 → 🏁 완성</li>
        </ol>
        {noKey && (
          <div className="notice">
            먼저 <b>AI 연결</b>이 필요해요. 무료 Gemini 키를 넣거나, 키 없이 체험하려면 “모의 AI”를 고르세요.{' '}
            <button className="btn small" onClick={openSettings}>
              설정 열기
            </button>
          </div>
        )}
        <button className="btn primary big" onClick={create}>
          ＋ 새 곡 만들기
        </button>
      </section>

      <section className="stack">
        <h2>내 곡</h2>
        {items === null && <p className="muted">불러오는 중…</p>}
        {items?.length === 0 && <p className="muted">아직 만든 곡이 없어요.</p>}
        {items?.map((p) => {
          const v = p.versions.at(-1)
          return (
            <a key={p.id} className="card row-link" href={`#/p/${p.id}/${v ? 'review' : 'chat'}`}>
              <div>
                <div className="title">
                  {p.final && '🏁 '}
                  {v?.concept.title || p.name}
                </div>
                <div className="muted small">
                  {p.vocal ? '🎤 보컬' : '🎹 연주곡'} · 버전 {p.versions.length}개 · 음원 {p.takes.length}개 ·{' '}
                  {new Date(p.updatedAt).toLocaleString('ko-KR', { dateStyle: 'short', timeStyle: 'short' })}
                </div>
              </div>
              <span className="arrow">›</span>
            </a>
          )
        })}
      </section>

      <section className="card stack">
        <h3>백업</h3>
        <p className="muted small">곡은 이 브라우저에만 저장돼요. 다른 기기로 옮기거나 백업하려면 파일로 내보내세요.</p>
        <div className="row wrap">
          <button
            className="btn"
            disabled={!items?.length}
            onClick={async () => downloadBlob(await exportProjects(items ?? [], true), `song-maker-backup-${Date.now()}.json`)}
          >
            ⬇ 전체 내보내기
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            ⬆ 백업 파일 가져오기
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onImport(f)
              e.target.value = ''
            }}
          />
        </div>
      </section>
    </div>
  )
}
