import { useEffect, useMemo, useRef, useState } from 'react'
import { LightsButton } from '../components/LightsButton'
import { Icon, Note } from '../components/ui'
import { PANEL, showFrame, useLights } from '../lib/lights'
import { renderScene, type SceneKind } from '../lib/scenes'
import { getProgress } from '../lib/store'
import { prep, useSize } from '../lib/util'

// "Same screen, more pixels": the 16 × 16 light panel never changes size, but we can pretend it
// only has 2 × 2, 4 × 4 or 8 × 8 pixels by making blocks of lights share one colour.
// Each block's colour is the AVERAGE of the picture underneath it (block averaging).

type Src = SceneKind | 'mine'
const PICS: { id: Src; name: string }[] = [
  { id: 'character', name: 'Blip' }, { id: 'rocket', name: 'Rocket' }, { id: 'football', name: 'Football' },
  { id: 'landscape', name: 'Landscape' }, { id: 'mine', name: 'My drawing' },
]
const LEVELS = [2, 4, 8, 16]
const BIG = 256 // the "real world" picture we sample from

/** A square 256 × 256 picture as RGB numbers. */
function sourcePixels(src: Src): Uint8ClampedArray {
  const c = document.createElement('canvas')
  c.width = BIG; c.height = BIG
  const x = c.getContext('2d', { willReadFrequently: true })!
  if (src === 'mine') {
    const d = getProgress().artDraft
    x.fillStyle = '#000'; x.fillRect(0, 0, BIG, BIG)
    if (d) {
      const k = BIG / d.size
      d.pixels.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect((i % d.size) * k, Math.floor(i / d.size) * k, k, k) } })
    }
  } else {
    // Scenes are 16:9; take the middle square.
    const w = Math.round(BIG * 16 / 9)
    x.drawImage(renderScene(src, w, BIG), -(w - BIG) / 2, 0)
  }
  return x.getImageData(0, 0, BIG, BIG).data
}

/** Average n × n blocks, then repeat each block so the result still fills the 16 × 16 panel. */
function blockAverage(data: Uint8ClampedArray, n: number): string[] {
  const block = BIG / n
  const avg: string[] = []
  for (let by = 0; by < n; by++) for (let bx = 0; bx < n; bx++) {
    let r = 0, g = 0, b = 0
    for (let y = by * block; y < (by + 1) * block; y++) for (let x = bx * block; x < (bx + 1) * block; x++) {
      const k = (y * BIG + x) * 4
      r += data[k]; g += data[k + 1]; b += data[k + 2]
    }
    const m = block * block
    avg.push([r, g, b].map(v => Math.round(v / m).toString(16).padStart(2, '0')).join('').toUpperCase())
  }
  const out: string[] = []
  for (let y = 0; y < PANEL; y++) for (let x = 0; x < PANEL; x++) out.push(avg[Math.floor(y * n / PANEL) * n + Math.floor(x * n / PANEL)])
  return out
}

export default function PanelDemo() {
  const [pic, setPic] = useState<Src>('character')
  const [level, setLevel] = useState(2)
  const [playing, setPlaying] = useState(false)
  const [onPanel, setOnPanel] = useState(false)
  const lights = useLights()
  const data = useMemo(() => sourcePixels(pic), [pic])
  const frame = useMemo(() => blockAverage(data, level), [data, level])

  useEffect(() => { if (onPanel && lights.on) showFrame(frame) }, [onPanel, lights.on, frame])
  // Play: 2 × 2 → 4 × 4 → 8 × 8 → 16 × 16, a couple of seconds each, then stop.
  useEffect(() => {
    if (!playing) return
    if (level === 16) { setPlaying(false); return }
    const id = setTimeout(() => setLevel(l => LEVELS[LEVELS.indexOf(l) + 1] ?? 16), 2200)
    return () => clearTimeout(id)
  }, [playing, level])

  return (
    <div className="card" style={{ marginTop: 18 }}>
      <h3><Icon name="bulb" color="#ffd447" size={26} /> Same screen, more pixels</h3>
      <p className="muted" style={{ marginBottom: 12 }}>The light panel always stays the same size. Only the number of pixels changes!</p>
      <div className="bench even" style={{ gap: 18, alignItems: 'start' }}>
        <div>
          <PanelPreview frame={frame} level={level} />
          <p style={{ textAlign: 'center', marginTop: 10, fontFamily: 'Fredoka, Nunito, system-ui, sans-serif', fontSize: 'clamp(22px, 3.4vw, 30px)', fontWeight: 600 }}>
            {level} × {level} = <span style={{ color: 'var(--g)' }}>{level * level}</span> pixel{level * level === 1 ? '' : 's'}
          </p>
        </div>
        <div className="stack">
          <div className="seg" aria-label="How many pixels">
            {LEVELS.map(n => <button key={n} className={`chip ${level === n ? 'on' : ''}`} style={{ minHeight: 56, fontSize: 18, padding: '0 20px' }}
              onClick={() => { setPlaying(false); setLevel(n) }}>{n} × {n}</button>)}
          </div>
          <div className="row">
            <button className="btn primary" onClick={() => { setLevel(2); setPlaying(true) }}><Icon name="play" size={20} color="#fff" />Play 2 → 16</button>
            <LightsButton on={onPanel} onChange={setOnPanel} />
          </div>
          <div className="seg" aria-label="Picture">
            {PICS.map(p => <button key={p.id} className={`chip ${pic === p.id ? 'on' : ''}`} onClick={() => setPic(p.id)}>{p.name}</button>)}
          </div>
          <Note>Each big pixel shows the <b>average color</b> of the part of the picture it covers. More pixels means each one covers a smaller piece, so you can see more detail.</Note>
        </div>
      </div>
    </div>
  )
}

/** Looks like the real panel: round lights on black, with the current "big pixel" blocks outlined. */
function PanelPreview({ frame, level }: { frame: string[]; level: number }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, s.w, s.h)
    const cell = s.w / PANEL
    frame.forEach((hex, i) => {
      const x = (i % PANEL) * cell, y = Math.floor(i / PANEL) * cell
      ctx.fillStyle = `#${hex}`
      ctx.beginPath(); ctx.arc(x + cell / 2, y + cell / 2, cell * 0.36, 0, Math.PI * 2); ctx.fill()
    })
    const block = s.w / level
    ctx.strokeStyle = 'rgba(255,212,71,0.55)'; ctx.lineWidth = 2
    for (let i = 1; i < level && level < PANEL; i++) { // at 16 × 16 every light is its own pixel: no outlines
      ctx.beginPath(); ctx.moveTo(i * block, 0); ctx.lineTo(i * block, s.h); ctx.moveTo(0, i * block); ctx.lineTo(s.w, i * block); ctx.stroke()
    }
  }, [frame, level, s])
  return (
    <div ref={ref} className="fig" style={{ aspectRatio: '1 / 1', maxWidth: 420, margin: '0 auto' }} role="img"
      aria-label={`The light panel showing the picture with ${level} by ${level} pixels`}>
      <canvas ref={cv} />
      <span className="tag">16 × 16 lights</span>
    </div>
  )
}
