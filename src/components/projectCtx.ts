import { createContext, useContext } from 'react'
import type { Concept, Project, Version } from '../types'

export type TabId = 'chat' | 'review' | 'produce' | 'takes' | 'history'

export interface ProjectCtxValue {
  p: Project
  mutate: (fn: (d: Project) => void) => Promise<Project>
  run: <T>(label: string, fn: (signal: AbortSignal) => Promise<T>) => Promise<T | undefined>
  latest?: Version
  view?: Version
  setViewId: (id: string | null) => void
  go: (tab: TabId) => void
  /** 새 버전을 추가 (원본은 그대로, 비파괴) */
  addVersion: (d: Project, concept: Concept, reason: string, vocal?: boolean) => Version
}

export const ProjectCtx = createContext<ProjectCtxValue>(null as unknown as ProjectCtxValue)
export const useProject = () => useContext(ProjectCtx)
