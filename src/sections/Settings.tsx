import { useState } from 'react'
import { Icon, LightsDot, Note, Slider, TopBar } from '../components/ui'
import { clearPanel, LOCAL_POSSIBLE, MAX_BRI, ON_PANEL, showCalibration, testLights, updateLightSettings, useLights, type LightMode } from '../lib/lights'

const WORDS = { off: 'Lights are off', connecting: 'Looking for the lights…', ok: 'Lights connected!', error: 'Lights not connected' }

export default function Settings({ onBack }: { onBack: () => void }) {
  const { settings, status, statusMsg, on } = useLights()
  // Text fields are saved when you leave them (or press Connect), not on every key press.
  const [f, setF] = useState({ localUrl: settings.localUrl, broker: settings.broker, home: settings.home, secret: settings.secret })
  const [showSecret, setShowSecret] = useState(false)
  const [calib, setCalib] = useState(false)
  const mode: LightMode = settings.mode
  const pick = (m: LightMode) => updateLightSettings({ mode: m, ...f, home: f.home.trim(), broker: f.broker.trim() })
  const save = () => updateLightSettings({ ...f, home: f.home.trim(), broker: f.broker.trim() })
  const field = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF(o => ({ ...o, [k]: e.target.value })), onBlur: save })

  return (
    <>
      <TopBar title="Settings" icon="gear" color="#aab6da" onBack={onBack} />
      <div className="bench even">
        <div className="card">
          <h3><Icon name="bulb" color="#ffd447" size={26} /> Connect real lights</h3>
          <p className="muted">Show your pictures on the LED panel at home. Everything else works without it.</p>
          <div className="lights-status" style={{ margin: '14px 0' }} role="status">
            <LightsDot status={status} /> {WORDS[status]}
          </div>
          {statusMsg && status !== 'ok' && <p className="small muted" style={{ marginTop: -6 }}>{statusMsg}</p>}

          <div className="seg" role="radiogroup" aria-label="How to reach the lights" style={{ marginBottom: 12 }}>
            <button className={`chip ${mode === 'off' ? 'on' : ''}`} role="radio" aria-checked={mode === 'off'} onClick={() => pick('off')}>Off</button>
            {LOCAL_POSSIBLE && <button className={`chip ${mode === 'local' ? 'on' : ''}`} role="radio" aria-checked={mode === 'local'} onClick={() => pick('local')}>🏠 At home</button>}
            {!ON_PANEL && <button className={`chip ${mode === 'mqtt' ? 'on' : ''}`} role="radio" aria-checked={mode === 'mqtt'} onClick={() => pick('mqtt')}>🌍 Anywhere</button>}
          </div>

          {mode === 'local' && !ON_PANEL && (
            <label className="field">
              Lights address
              <input {...field('localUrl')} autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" />
            </label>
          )}
          {mode === 'mqtt' && <>
            <p className="small muted">For a grown-up: enter these once. They are saved only on this device.</p>
            <label className="field">Relay address<input {...field('broker')} placeholder="wss://mqtt.example.com" autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="url" /></label>
            <label className="field">Household code<input {...field('home')} placeholder="e.g. home1" autoCapitalize="off" autoCorrect="off" spellCheck={false} /></label>
            <label className="field">
              Pairing secret
              <span className="row" style={{ flexWrap: 'nowrap' }}>
                <input {...field('secret')} type={showSecret ? 'text' : 'password'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} style={{ flex: 1, minWidth: 0 }} />
                <button className="btn" type="button" onClick={() => setShowSecret(v => !v)}>{showSecret ? 'Hide' : 'Show'}</button>
              </span>
            </label>
          </>}

          <div className="row" style={{ marginTop: 6 }}>
            {mode === 'mqtt' && <button className="btn primary" onClick={save}>Connect</button>}
            <button className="btn" disabled={!on} onClick={() => { void testLights().then(ok => { if (ok) { setCalib(true); showCalibration() } }) }}>Test</button>
            <button className="btn" disabled={!on} onClick={() => { setCalib(false); clearPanel() }}>Clear lights</button>
          </div>
          {!LOCAL_POSSIBLE && <p className="small muted" style={{ marginTop: 10 }}>On this website the lights are reached over the internet (🌍 Anywhere). For a no-internet option, open the Pixel Lab page stored on the lights at <span className="code">http://pixellab.local/pixel.htm</span>.</p>}
          {mode === 'mqtt' && <p className="small muted" style={{ marginTop: 10 }}>Over the internet the lights update about 3 times a second. At home (on the lights' own page) they update about 15 times a second.</p>}
        </div>
        <div className="card">
          <h3>Brightness</h3>
          <Slider label="Lights brightness" value={settings.bri} min={1} max={MAX_BRI} onChange={v => updateLightSettings({ bri: v })}
            display={`${Math.round(settings.bri / MAX_BRI * 100)}%`} color="#ffd447" />
          <p className="small muted">The brightest setting is capped so the lights are kind to your eyes.</p>
          {calib && <Note>
            <b>Check the panel:</b> a <b style={{ color: 'var(--r)' }}>red line</b> along the top, starting in the top-left corner and pointing right.
            <b style={{ color: 'var(--g)' }}> Green</b> top-right, <b style={{ color: '#7fb0ff' }}>blue</b> bottom-left, <b style={{ color: '#fff' }}>white</b> bottom-right.
            If they are in other corners, a grown-up can fix the 2D layout in the WLED settings.
          </Note>}
        </div>
      </div>
    </>
  )
}
