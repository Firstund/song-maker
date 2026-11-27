import { createContext, useContext } from 'react'
import type { Settings } from './lib/settings'

export interface AppCtxValue {
  settings: Settings
  setSettings: (s: Settings) => void
  openSettings: () => void
  toast: (msg: string, kind?: 'ok' | 'err') => void
}

export const AppCtx = createContext<AppCtxValue>(null as unknown as AppCtxValue)
export const useApp = () => useContext(AppCtx)
