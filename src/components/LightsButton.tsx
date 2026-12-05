import { useEffect, useState } from 'react'
import { useLights } from '../lib/lights'
import { Icon, LightsDot } from './ui'

/**
 * Big "Show on lights" toggle used by the labs. When the lights aren't set up it explains
 * where to turn them on instead of doing nothing.
 */
export function LightsButton({ on, onChange, label = 'Show on lights' }: { on: boolean; onChange: (v: boolean) => void; label?: string }) {
  const lights = useLights()
  const [hint, setHint] = useState(false)
  useEffect(() => { if (!hint) return; const id = setTimeout(() => setHint(false), 2600); return () => clearTimeout(id) }, [hint])
  const active = on && lights.on
  return (
    <>
      <button className={`btn ${active ? 'on' : ''}`} aria-pressed={active}
        onClick={() => { if (!lights.on) { setHint(true); return } onChange(!on) }}>
        {lights.on && <LightsDot status={lights.status} />}<Icon name="bulb" size={22} />{label}
      </button>
      {hint && <span className="small" style={{ color: 'var(--y)', fontWeight: 800 }} role="status">First turn on the lights in Settings ⚙️</span>}
    </>
  )
}
