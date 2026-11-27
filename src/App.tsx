import { useCallback, useEffect, useState } from 'react'
import { AppCtx } from './ctx'
import { applyUrlOverrides, loadSettings, saveSettings, type Settings } from './lib/settings'
import { PROVIDER_INFO } from './ai'
import ProjectList from './components/ProjectList'
import ProjectView from './components/ProjectView'
import SettingsDialog from './components/SettingsDialog'

function useHash() {
  const [h, setH] = useState(location.hash)
  useEffect(() => {
    const f = () => setH(location.hash)
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return h
}

export default function App() {
  const [settings, setS] = useState<Settings>(() => applyUrlOverrides(loadSettings()))
  const [showSettings, setShowSettings] = useState(false)
  const [toastMsg, setToast] = useState<{ msg: string; kind: 'ok' | 'err'; id: number } | null>(null)
  const hash = useHash()
  const m = hash.match(/^#\/p\/([^/]+)(?:\/(\w+))?/)

  const setSettings = useCallback((s: Settings) => {
    setS(s)
    saveSettings(s)
  }, [])
  const toast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now()
    setToast({ msg, kind, id })
    setTimeout(() => setToast((t) => (t?.id === id ? null : t)), kind === 'err' ? 7000 : 2500)
  }, [])

  const needsKey =
    (settings.provider === 'gemini' && !settings.geminiKey) || (settings.provider === 'openai' && !settings.openaiKey)

  return (
    <AppCtx.Provider value={{ settings, setSettings, openSettings: () => setShowSettings(true), toast }}>
      <header className="topbar">
        <a className="brand" href="#/">
          <span className="logo">♪</span> 송메이커
        </a>
        <button className={'chip ' + (needsKey ? 'warn' : '')} onClick={() => setShowSettings(true)} aria-label="설정">
          ⚙️ {needsKey ? 'AI 연결 필요' : PROVIDER_INFO[settings.provider].label.split(' (')[0]}
        </button>
      </header>
      <main className="main">
        {m ? <ProjectView key={m[1]} id={m[1]} tab={m[2]} /> : <ProjectList />}
      </main>
      {showSettings && <SettingsDialog onClose={() => setShowSettings(false)} />}
      {toastMsg && (
        <div className={'toast ' + toastMsg.kind} role="status" onClick={() => setToast(null)}>
          {toastMsg.msg}
        </div>
      )}
    </AppCtx.Provider>
  )
}
