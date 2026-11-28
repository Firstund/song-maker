import { useState } from 'react'
import { PROVIDER_INFO, complete } from '../ai'
import { useApp } from '../ctx'
import type { ProviderId, Settings } from '../lib/settings'
import { DEFAULT_GEMINI_MODEL, GEMINI_MODEL_CHOICES } from '../ai/geminiApi'

export default function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { settings, setSettings, toast } = useApp()
  const [s, set] = useState<Settings>(settings)
  const [testing, setTesting] = useState(false)
  const up = (patch: Partial<Settings>) => set({ ...s, ...patch })

  async function test() {
    setTesting(true)
    try {
      const r = await complete({ task: 'test', system: 'Reply with JSON only.', parts: [{ type: 'text', text: 'Return {"ok":true}' }], json: true }, s)
      toast('연결 성공! 응답: ' + r.slice(0, 60))
    } catch (e) {
      toast((e as Error).message, 'err')
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="설정">
        <div className="row between">
          <h2>⚙️ AI 연결 설정</h2>
          <button className="btn ghost" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <p className="muted small">키는 이 브라우저(localStorage)에만 저장되고, 고른 AI 회사 말고는 어디에도 보내지 않아요.</p>

        <fieldset className="stack">
          <legend>어떤 AI를 쓸까요?</legend>
          {(Object.keys(PROVIDER_INFO) as ProviderId[]).map((id) => (
            <label key={id} className={'radio ' + (s.provider === id ? 'on' : '')}>
              <input type="radio" name="prov" checked={s.provider === id} onChange={() => up({ provider: id })} />
              {PROVIDER_INFO[id].label}
            </label>
          ))}
        </fieldset>

        {s.provider === 'gemini' && (
          <div className="stack">
            <label className="field">
              Gemini API 키
              <input type="password" value={s.geminiKey} onChange={(e) => up({ geminiKey: e.target.value.trim() })} placeholder="AIza..." autoComplete="off" />
            </label>
            <a className="small" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              → Google AI Studio에서 무료 키 만들기
            </a>
            <label className="field">
              모델
              <input list="gemini-models" data-testid="gemini-model" value={s.geminiModel} onChange={(e) => up({ geminiModel: e.target.value.trim() })} />
              <datalist id="gemini-models">
                {GEMINI_MODEL_CHOICES.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </datalist>
            </label>
            <p className="muted small">
              기본 {DEFAULT_GEMINI_MODEL}. 모델이 없어졌다는 오류(404)가 나면 쓸 수 있는 최신 Flash 모델을 자동으로 찾아 바꿔요.
            </p>
          </div>
        )}
        {s.provider === 'openai-compat' && (
          <div className="stack">
            <p className="muted small">
              LM Studio는 이 페이지를 <b>LM Studio가 켜진 PC의 브라우저</b>에서 열 때만 연결돼요. LM Studio Developer 탭에서 서버를 켜고
              Settings의 <b>Enable CORS</b>를 켜 주세요.
            </p>
            <label className="field">
              서버 주소 (Base URL)
              <input value={s.compatBaseUrl} onChange={(e) => up({ compatBaseUrl: e.target.value.trim() })} />
            </label>
            <label className="field">
              모델 이름
              <input value={s.compatModel} onChange={(e) => up({ compatModel: e.target.value.trim() })} />
            </label>
            <label className="field">
              API 키 (LM Studio는 아무 값)
              <input value={s.compatKey} onChange={(e) => up({ compatKey: e.target.value.trim() })} />
            </label>
          </div>
        )}
        {s.provider === 'openai' && (
          <div className="stack">
            <label className="field">
              OpenAI API 키 (유료, ChatGPT 구독과 별개)
              <input type="password" value={s.openaiKey} onChange={(e) => up({ openaiKey: e.target.value.trim() })} placeholder="sk-..." autoComplete="off" />
            </label>
            <label className="field">
              모델
              <input value={s.openaiModel} onChange={(e) => up({ openaiModel: e.target.value.trim() })} />
            </label>
          </div>
        )}
        {s.provider === 'mock' && <p className="notice">모의 AI는 정해진 예시만 돌려줘요. 화면 흐름 체험용이에요.</p>}

        <button className="btn" onClick={test} disabled={testing}>
          {testing ? '확인 중…' : '🔌 연결 테스트'}
        </button>

        <fieldset className="stack">
          <legend>Suno 스타일 칸 글자 수</legend>
          <select value={s.sunoStyleLimit} onChange={(e) => up({ sunoStyleLimit: Number(e.target.value) })}>
            <option value={1000}>1000자 (현재 Suno, 기본)</option>
            <option value={200}>200자 (짧게, 예전 모델용)</option>
          </select>
        </fieldset>

        <div className="row end">
          <button className="btn ghost" onClick={onClose}>
            취소
          </button>
          <button
            className="btn primary"
            onClick={() => {
              setSettings(s)
              toast('저장했어요.')
              onClose()
            }}
          >
            저장
          </button>
        </div>
      </div>
    </div>
  )
}
