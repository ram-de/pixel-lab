import { useEffect, useRef, useState } from 'react'
import type { Section } from '../App'
import { Note, SimNote, Slider, TopBar } from '../components/ui'
import { drawSubpixels, fmt, prep, rgb, textOn, toHex, useSize } from '../lib/util'
import { LightsButton } from '../components/LightsButton'
import { showColor, useLights } from '../lib/lights'

const PRESETS: [string, number, number, number][] = [
  ['Yellow', 255, 255, 0], ['Orange', 255, 140, 0], ['Purple', 140, 0, 255], ['Pink', 255, 105, 180],
  ['Cyan', 0, 255, 255], ['White', 255, 255, 255], ['Black', 0, 0, 0],
]

function recipeName(r: number, g: number, b: number) {
  const hit = PRESETS.find(p => p[1] === r && p[2] === g && p[3] === b)
  if (hit) return hit[0]
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  if (max < 30) return 'Almost black'
  if (max - min < 25) return max > 220 ? 'Almost white' : 'Grey'
  return 'Your own color'
}

export default function RgbLab({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [c, setC] = useState({ r: 255, g: 200, b: 0 })
  const { r, g, b } = c
  const set = (k: 'r' | 'g' | 'b') => (v: number) => setC(o => ({ ...o, [k]: v }))
  const name = recipeName(r, g, b)
  const index = r * 65536 + g * 256 + b + 1
  const lights = useLights()
  const [onPanel, setOnPanel] = useState(false)
  // Whole-panel color: all 256 real lights glow with the slider recipe.
  useEffect(() => { if (onPanel && lights.on) showColor(toHex(r, g, b)) }, [onPanel, lights.on, r, g, b])

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <LightCircles r={r} g={g} b={b} />
          <div className="card">
            <div className="row" style={{ alignItems: 'stretch' }}>
              <div className="swatch-big grow" style={{ background: rgb(r, g, b), color: textOn(r, g, b), minWidth: 180 }} aria-live="polite">
                <div style={{ textAlign: 'center' }}>{name}<div className="small" style={{ fontFamily: 'Nunito, system-ui, sans-serif', opacity: .85 }}>{toHex(r, g, b)}</div></div>
              </div>
              <Subpixel r={r} g={g} b={b} />
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>Left: the color your eye sees. Right: one pixel up close — three tiny lights glowing at your slider brightness.</p>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Brightness sliders</h3>
            <Slider label={<span style={{ color: 'var(--r)' }}>Red light</span>} value={r} min={0} max={255} onChange={set('r')} color="#ff4d5e" track={`linear-gradient(90deg,#000,#ff2a2a)`} />
            <Slider label={<span style={{ color: 'var(--g)' }}>Green light</span>} value={g} min={0} max={255} onChange={set('g')} color="#3ee07a" track={`linear-gradient(90deg,#000,#22ff55)`} />
            <Slider label={<span style={{ color: '#7fb0ff' }}>Blue light</span>} value={b} min={0} max={255} onChange={set('b')} color="#4a8bff" track={`linear-gradient(90deg,#000,#3a6bff)`} />
            <p className="small muted">0 means the light is off. 255 means it is shining as bright as it can.</p>
            <div className="row" style={{ marginTop: 10 }}>
              <LightsButton on={onPanel} onChange={setOnPanel} label="Color the whole panel" />
            </div>
            {onPanel && lights.on && <p className="small muted" style={{ marginTop: 6 }}>Each real light on the panel has a tiny red, green and blue LED inside, just like a screen pixel!</p>}
          </div>
          <div className="card">
            <h3>Color recipes</h3>
            <div className="seg">
              {PRESETS.map(([n, pr, pg, pb]) => (
                <button key={n} className={`chip ${pr === r && pg === g && pb === b ? 'on' : ''}`} onClick={() => setC({ r: pr, g: pg, b: pb })}>
                  <span className="sw" style={{ background: rgb(pr, pg, pb) }} />{n}
                </button>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 10 }}>
              Recipe: <span className="code">R {r} · G {g} · B {b}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="bench even" style={{ marginTop: 18 }}>
        <div className="card explain">
          <h4>Mixing light is not like mixing paint</h4>
          <PaintVsLight />
          <p>When you mix <b>paint</b>, every new color soaks up (takes away) more light, so the mix gets <b>darker</b>. Red + green paint makes a muddy brown.</p>
          <p>A screen mixes <b>light</b>. Each new light <b>adds</b> more brightness, so the mix gets <b>brighter</b>. Red light + green light makes <b style={{ color: 'var(--y)' }}>yellow</b>, and all three together make <b>white</b>! Scientists call this <i>additive</i> mixing.</p>
        </div>
        <div className="card explain">
          <h4>How many colors can RGB make?</h4>
          <p>Each light has <b>256</b> brightness steps (0 to 255). Every red step can go with every green step and every blue step:</p>
          <div className="row" style={{ justifyContent: 'center', gap: 8, fontFamily: 'Fredoka, Nunito, system-ui, sans-serif', fontSize: 'clamp(20px,3.6vw,30px)', fontWeight: 600, padding: '6px 0' }}>
            <span style={{ color: 'var(--r)' }}>256</span>×<span style={{ color: 'var(--g)' }}>256</span>×<span style={{ color: '#7fb0ff' }}>256</span>=<span>16,777,216</span>
          </div>
          <p>That's almost <b>17 million</b> colors! The color on your screen right now is color number <b>{fmt(index)}</b> of {fmt(16777216)}.</p>
          <Note>If you looked at one new color every second, it would take you more than <b>6 months</b> without sleeping to see them all.</Note>
        </div>
      </div>
      <div style={{ marginTop: 18 }}><SimNote /></div>
    </>
  )
}

function Subpixel({ r, g, b }: { r: number; g: number; b: number }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    ctx.clearRect(0, 0, s.w, s.h)
    const size = Math.min(s.w, s.h - 22)
    const x = (s.w - size) / 2
    drawSubpixels(ctx, x, 0, size, r, g, b)
    ctx.font = '800 13px Nunito, sans-serif'; ctx.textAlign = 'center'
    ;[['R', r, '#ff6b78'], ['G', g, '#5cf090'], ['B', b, '#7fb0ff']].forEach(([l, v, col], i) => {
      ctx.fillStyle = col as string
      ctx.fillText(`${l} ${v}`, x + size * (i + 0.5) / 3, s.h - 4)
    })
  }, [r, g, b, s])
  return <div ref={ref} className="fig" style={{ width: 150, height: 150, flex: 'none', background: 'transparent' }} aria-label={`One pixel: red ${r}, green ${g}, blue ${b}`} role="img"><canvas ref={cv} /></div>
}

function LightCircles({ r, g, b }: { r: number; g: number; b: number }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const [pos, setPos] = useState([{ x: 0.5, y: 0.36 }, { x: 0.37, y: 0.62 }, { x: 0.63, y: 0.62 }])
  const drag = useRef<number | null>(null)

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, s.w, s.h)
    ctx.globalCompositeOperation = 'lighter'
    const R = Math.min(s.w, s.h) * 0.27
    const cols = [[r, 0, 0], [0, g, 0], [0, 0, b]]
    // order: red top, green left, blue right
    const order = [0, 1, 2]
    order.forEach(i => {
      const p = pos[i]
      const cx = p.x * s.w, cy = p.y * s.h
      const [cr, cg, cb] = cols[i]
      const grd = ctx.createRadialGradient(cx, cy, R * 0.75, cx, cy, R * 1.12)
      grd.addColorStop(0, rgb(cr, cg, cb)); grd.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.fillStyle = grd
      ctx.beginPath(); ctx.arc(cx, cy, R * 1.12, 0, Math.PI * 2); ctx.fill()
    })
    ctx.globalCompositeOperation = 'source-over'
    ctx.font = '800 14px Nunito, sans-serif'; ctx.textAlign = 'center'
    const labels = ['Red', 'Green', 'Blue']
    order.forEach(i => {
      const p = pos[i]
      const dx = p.x - 0.5, dy = p.y - 0.53
      const d = Math.hypot(dx, dy) || 1
      const lx = p.x * s.w + (dx / d) * R * 0.6, ly = p.y * s.h + (dy / d) * R * 0.6
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.beginPath(); ctx.roundRect(lx - 30, ly - 13, 60, 24, 12); ctx.fill()
      ctx.fillStyle = '#fff'; ctx.fillText(labels[i], lx, ly + 4)
    })
  }, [r, g, b, s, pos])

  const pt = (e: React.PointerEvent) => {
    const rc = (e.currentTarget as HTMLElement).getBoundingClientRect()
    return { x: (e.clientX - rc.left) / rc.width, y: (e.clientY - rc.top) / rc.height }
  }
  return (
    <div ref={ref} className="fig" style={{ aspectRatio: '4 / 3', cursor: 'grab' }}
      onPointerDown={e => {
        const p = pt(e)
        let best = -1, bd = 1e9
        pos.forEach((q, i) => { const d = Math.hypot((q.x - p.x) * s.w, (q.y - p.y) * s.h); if (d < bd) { bd = d; best = i } })
        if (bd < Math.min(s.w, s.h) * 0.3) { drag.current = best; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) }
      }}
      onPointerMove={e => {
        if (drag.current === null) return
        const p = pt(e), i = drag.current
        setPos(o => o.map((q, k) => k === i ? { x: Math.max(0.1, Math.min(0.9, p.x)), y: Math.max(0.1, Math.min(0.9, p.y)) } : q))
      }}
      onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
      role="img" aria-label="Three overlapping circles of red, green and blue light">
      <canvas ref={cv} />
      <span className="tag">Drag the lights to mix them</span>
    </div>
  )
}

function PaintVsLight() {
  return (
    <svg viewBox="0 0 440 150" style={{ width: '100%', height: 'auto' }} role="img" aria-label="Paint mixing makes darker colors, light mixing makes brighter colors">
      <rect x="0" y="0" width="210" height="150" rx="16" fill="#f4ecdf" />
      <circle cx="80" cy="62" r="38" fill="#e23b3b" opacity=".85" />
      <circle cx="130" cy="62" r="38" fill="#2f9e44" opacity=".85" style={{ mixBlendMode: 'multiply' }} />
      <text x="105" y="128" textAnchor="middle" fill="#3b2a1a" fontFamily="Nunito, system-ui, sans-serif" fontWeight="800" fontSize="15">Paint: darker 🎨</text>
      <rect x="230" y="0" width="210" height="150" rx="16" fill="#000" />
      <g style={{ mixBlendMode: 'screen' }}>
        <circle cx="310" cy="62" r="38" fill="#ff0000" />
        <circle cx="360" cy="62" r="38" fill="#00ff00" style={{ mixBlendMode: 'screen' }} />
      </g>
      <text x="335" y="128" textAnchor="middle" fill="#fff" fontFamily="Nunito, system-ui, sans-serif" fontWeight="800" fontSize="15">Light: brighter 💡</text>
    </svg>
  )
}
