import { useCallback, useEffect, useRef, useState } from 'react'
import { useApp } from '../ctx'
import { uid } from '../lib/id'
import { getProject, saveProject } from '../storage/db'
import type { Concept, Project, Version } from '../types'
import ChatTab from './ChatTab'
import HistoryTab from './HistoryTab'
import ProduceTab from './ProduceTab'
import { ProjectCtx, type TabId } from './projectCtx'
import ReviewTab from './ReviewTab'
import TakesTab from './TakesTab'

const TABS: { id: TabId; icon: string; label: string }[] = [
  { id: 'chat', icon: '💬', label: '대화' },
  { id: 'review', icon: '📝', label: '검토' },
  { id: 'produce', icon: '🎛', label: '제작' },
  { id: 'takes', icon: '🎧', label: '음원' },
  { id: 'history', icon: '🕘', label: '기록' },
]

export default function ProjectView({ id, tab }: { id: string; tab?: string }) {
  const { toast } = useApp()
  const [p, setP] = useState<Project | null | undefined>(undefined)
  const ref = useRef<Project | null>(null)
  const [busy, setBusy] = useState<{ label: string; ctl: AbortController } | null>(null)
  const [viewId, setViewId] = useState<string | null>(null)
  const current = (TABS.find((t) => t.id === tab)?.id ?? 'chat') as TabId

  useEffect(() => {
    getProject(id).then((x) => {
      ref.current = x ?? null
      setP(x ?? null)
    })
  }, [id])

  const mutate = useCallback(async (fn: (d: Project) => void) => {
    const d = structuredClone(ref.current!)
    fn(d)
    d.updatedAt = Date.now()
    ref.current = d
    setP(d)
    await saveProject(d)
    return d
  }, [])

  const run = useCallback(
    async <T,>(label: string, fn: (signal: AbortSignal) => Promise<T>) => {
      const ctl = new AbortController()
      setBusy({ label, ctl })
      try {
        return await fn(ctl.signal)
      } catch (e) {
        if ((e as Error).name !== 'AbortError') toast((e as Error).message, 'err')
        return undefined
      } finally {
        setBusy(null)
      }
    },
    [toast],
  )

  const addVersion = useCallback((d: Project, concept: Concept, reason: string, vocal?: boolean): Version => {
    const v: Version = {
      id: uid('v'),
      n: (d.versions.at(-1)?.n ?? 0) + 1,
      createdAt: Date.now(),
      reason,
      vocal: vocal ?? d.vocal,
      language: d.language,
      concept,
    }
    d.versions.push(v)
    return v
  }, [])

  if (p === undefined) return <p className="muted">불러오는 중…</p>
  if (p === null)
    return (
      <div className="card">
        이 곡을 찾을 수 없어요. <a href="#/">목록으로</a>
      </div>
    )

  const latest = p.versions.at(-1)
  const view = p.versions.find((v) => v.id === viewId) ?? latest
  const go = (t: TabId) => {
    location.hash = `#/p/${p.id}/${t}`
    window.scrollTo(0, 0)
  }

  return (
    <ProjectCtx.Provider value={{ p, mutate, run, latest, view, setViewId, go, addVersion }}>
      <div className="project">
        <div className="proj-head">
          <a href="#/" className="btn ghost small" aria-label="목록">
            ‹ 목록
          </a>
          <input
            className="proj-name"
            value={p.name}
            onChange={(e) => void mutate((d) => void (d.name = e.target.value))}
            aria-label="곡 이름"
          />
          {p.final && <span className="badge ok">🏁 완성</span>}
        </div>
        <div className="tab-body">
          {current === 'chat' && <ChatTab />}
          {current === 'review' && <ReviewTab />}
          {current === 'produce' && <ProduceTab />}
          {current === 'takes' && <TakesTab />}
          {current === 'history' && <HistoryTab />}
        </div>
        <nav className="tabbar">
          {TABS.map((t) => (
            <button key={t.id} className={current === t.id ? 'on' : ''} onClick={() => go(t.id)}>
              <span className="ico">{t.icon}</span>
              <span>{t.label}</span>
            </button>
          ))}
        </nav>
      </div>
      {busy && (
        <div className="busy" role="alert">
          <div className="busy-box">
            <div className="spinner" />
            <div>{busy.label}</div>
            <div className="muted small">AI가 생각 중이에요. 보통 10~60초 걸려요.</div>
            <button className="btn small" onClick={() => busy.ctl.abort()}>
              취소
            </button>
          </div>
        </div>
      )}
    </ProjectCtx.Provider>
  )
}
