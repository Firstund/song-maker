import { useState } from 'react'
import { copyText } from './util'

export default function CopyField({ label, value, limit, rows = 3, help }: { label: string; value: string; limit?: number; rows?: number; help?: string }) {
  const [done, setDone] = useState(false)
  return (
    <div className="copy-field">
      <div className="row between">
        <b>{label}</b>
        <span className={'muted small ' + (limit && value.length > limit ? 'danger' : '')}>
          {value.length}
          {limit ? ` / ${limit}자` : '자'}
        </span>
      </div>
      {help && <div className="muted small">{help}</div>}
      <textarea readOnly rows={rows} value={value} onFocus={(e) => e.target.select()} />
      <button
        className={'btn ' + (done ? 'ok' : 'primary')}
        disabled={!value}
        onClick={async () => {
          if (await copyText(value)) {
            setDone(true)
            setTimeout(() => setDone(false), 1500)
          }
        }}
      >
        {done ? '✓ 복사됨' : `📋 ${label} 복사`}
      </button>
    </div>
  )
}
