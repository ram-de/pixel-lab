import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Section } from '../App'
import { Slider, TopBar } from '../components/ui'
import { drawSubpixels, fmt, prep, rgb, useSize } from '../lib/util'

interface Term { id: string; word: string; say?: string; def: ReactNode; more: ReactNode; Demo: () => ReactNode }

function useCanvas(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, deps: unknown[], aspect = '1 / 1', onTap?: (x: number, y: number) => void) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const ctx = prep(cv.current, s.w, s.h, s.dpr); if (ctx) draw(ctx, s.w, s.h) }, [s, ...deps]) // eslint-disable-line
  return (
    <div ref={ref} className="fig" style={{ aspectRatio: aspect, maxWidth: 360, width: '100%', margin: '0 auto', cursor: onTap ? 'pointer' : 'default' }}
      onPointerDown={onTap ? e => { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); onTap((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) } : undefined}>
      <canvas ref={cv} />
    </div>
  )
}

/** Render a filled circle (a "ball") on an n × n grid and draw it into a box. */
function drawBallGrid(ctx: CanvasRenderingContext2D, w: number, h: number, n: number, color: string, grid = true) {
  ctx.fillStyle = '#0d1430'; ctx.fillRect(0, 0, w, h)
  const c = w / n
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (x + 0.5) / n - 0.5, dy = (y + 0.5) / n - 0.5
    if (dx * dx + dy * dy < 0.38 * 0.38) { ctx.fillStyle = color; ctx.fillRect(x * c, y * c, c + 0.5, c + 0.5) }
  }
  if (grid && c > 5) {
    ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.beginPath()
    for (let i = 0; i <= n; i++) { ctx.moveTo(i * c, 0); ctx.lineTo(i * c, h); ctx.moveTo(0, i * c); ctx.lineTo(w, i * c) }
    ctx.stroke()
  }
}

function PixelDemo() {
  const [on, setOn] = useState<boolean[]>(() => Array.from({ length: 64 }, (_, i) => [18, 21, 42, 45, 50, 51, 52, 53].includes(i)))
  const el = useCanvas((ctx, w) => {
    const c = w / 8
    on.forEach((v, i) => { ctx.fillStyle = v ? '#ffd447' : ((i % 8 + Math.floor(i / 8)) % 2 ? '#26325a' : '#1d2847'); ctx.fillRect((i % 8) * c + 1, Math.floor(i / 8) * c + 1, c - 2, c - 2) })
  }, [on], '1 / 1', (x, y) => { const i = Math.floor(y * 8) * 8 + Math.floor(x * 8); setOn(o => o.map((v, k) => k === i ? !v : v)) })
  return <>{el}<p className="small muted">Tap squares to switch pixels on and off. You've made a picture with just 64 pixels!</p></>
}
function SubpixelDemo() {
  const [v, setV] = useState([255, 120, 0])
  const el = useCanvas((ctx, w, h) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); drawSubpixels(ctx, w * 0.1, h * 0.1, w * 0.8, v[0], v[1], v[2]) }, [v])
  return <>{el}
    {['Red', 'Green', 'Blue'].map((n, i) => <Slider key={n} label={n} value={v[i]} min={0} max={255} onChange={x => setV(o => o.map((y, k) => k === i ? x : y))} color={['#ff4d5e', '#3ee07a', '#4a8bff'][i]} />)}
    <div className="swatch-big" style={{ background: rgb(v[0], v[1], v[2]), minHeight: 50, fontSize: 16 }}>From far away, it looks like this</div>
  </>
}
function RgbDemo() {
  const [on, setOn] = useState([true, true, false])
  const c = rgb(on[0] ? 255 : 0, on[1] ? 255 : 0, on[2] ? 255 : 0)
  const names: Record<string, string> = { '000': 'Black (all off)', '100': 'Red', '010': 'Green', '001': 'Blue', '110': 'Yellow', '101': 'Magenta', '011': 'Cyan', '111': 'White' }
  return <>
    <div className="swatch-big" style={{ background: c, color: on[1] || (on[0] && on[2]) ? '#111a33' : '#fff' }}>{names[on.map(Number).join('')]}</div>
    <div className="row" style={{ marginTop: 10 }}>
      {['Red', 'Green', 'Blue'].map((n, i) => <button key={n} className={`btn ${on[i] ? 'on' : ''}`} style={on[i] ? { background: ['#ff4d5e', '#3ee07a', '#4a8bff'][i], color: '#fff' } : {}} onClick={() => setOn(o => o.map((v, k) => k === i ? !v : v))}>{n} {on[i] ? 'on' : 'off'}</button>)}
    </div>
  </>
}
function ResolutionDemo() {
  const [n, setN] = useState(8)
  const el = useCanvas((ctx, w, h) => drawBallGrid(ctx, w, h, n, '#ff9a3d'), [n])
  return <>{el}<div className="seg" style={{ marginTop: 10 }}>{[4, 8, 16, 32, 64].map(k => <button key={k} className={`chip ${n === k ? 'on' : ''}`} onClick={() => setN(k)}>{k} × {k}</button>)}</div>
    <p className="small muted">Same ball, more pixels = rounder edges. {n} × {n} = {fmt(n * n)} pixels.</p></>
}
function BrightnessDemo() {
  const [b, setB] = useState(128)
  return <>
    <div className="swatch-big" style={{ background: rgb(b, b, b), color: b > 140 ? '#111a33' : '#fff' }}>R {b} · G {b} · B {b}</div>
    <Slider label="Brightness of all three lights" value={b} min={0} max={255} onChange={setB} color="#ffd447" track="linear-gradient(90deg,#000,#fff)" />
    <p className="small muted">All three lights at the same brightness make grey. 0 = black, 255 = white.</p>
  </>
}
function DepthDemo() {
  const [bits, setBits] = useState(2)
  const levels = 2 ** bits
  const el = useCanvas((ctx, w, h) => {
    const rows = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1]]
    rows.forEach((m, r) => {
      for (let x = 0; x < w; x++) {
        const v = Math.round(Math.floor((x / w) * levels) / (levels - 1) * 255)
        ctx.fillStyle = rgb(m[0] * v, m[1] * v, m[2] * v); ctx.fillRect(x, (r * h) / 4, 1.2, h / 4)
      }
    })
  }, [levels], '2 / 1')
  return <>{el}
    <Slider label="Bits per color" value={bits} min={1} max={8} onChange={setBits} display={`${bits} bit${bits > 1 ? 's' : ''}`} color="#a77bff" />
    <p className="small muted"><b>{levels}</b> steps for each light → {levels} × {levels} × {levels} = <b>{fmt(levels ** 3)}</b> colors. {bits === 8 ? 'Smooth! This is how most screens work.' : 'See the stripes? Not enough steps!'}</p></>
}
function DensityDemo() {
  const [n, setN] = useState(12)
  const el = useCanvas((ctx, w, h) => drawBallGrid(ctx, w, h, n, '#5fe6f5'), [n])
  return <>{el}<Slider label="Pixels packed into this same box" value={n} min={4} max={96} onChange={setN} display={`${n} across`} color="#5fe6f5" />
    <p className="small muted">The box stays the same size. More pixels squeezed in = higher pixel density = smoother picture.</p></>
}
function PpiDemo() {
  const [ppi, setPpi] = useState(20)
  const el = useCanvas((ctx, w, h) => {
    ctx.fillStyle = '#0d1430'; ctx.fillRect(0, 0, w, h)
    const inch = w * 0.8, x0 = w * 0.1, y0 = h * 0.35, c = inch / ppi
    for (let i = 0; i < ppi; i++) { ctx.fillStyle = i % 2 ? '#4a8bff' : '#ff4d5e'; ctx.fillRect(x0 + i * c, y0, Math.max(0.5, c - (c > 3 ? 1 : 0)), h * 0.25) }
    ctx.strokeStyle = '#ffd447'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0, h * 0.75); ctx.lineTo(x0 + inch, h * 0.75); ctx.moveTo(x0, h * 0.7); ctx.lineTo(x0, h * 0.8); ctx.moveTo(x0 + inch, h * 0.7); ctx.lineTo(x0 + inch, h * 0.8); ctx.stroke()
    ctx.fillStyle = '#ffd447'; ctx.font = '800 14px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('1 inch (pretend)', w / 2, h * 0.92)
  }, [ppi], '2 / 1')
  return <>{el}<Slider label="Pixels per inch" value={ppi} min={2} max={120} onChange={setPpi} display={`${ppi} PPI`} color="#ffd447" />
    <p className="small muted">A real phone fits about 460 pixels in one inch — far too tiny to draw here!</p></>
}
function StandardsDemo() {
  const list = [['HD', 1280, 720, '#ff4d5e'], ['Full HD', 1920, 1080, '#3ee07a'], ['4K', 3840, 2160, '#4a8bff'], ['8K', 7680, 4320, '#a77bff']] as const
  const [k, setK] = useState(1)
  const [n, w, h, c] = list[k]
  return <>
    <svg viewBox="0 0 320 180" style={{ width: '100%', height: 'auto', background: '#0d1430', borderRadius: 14 }} role="img" aria-label={`${n} compared with 8K`}>
      {list.map(([nm, lw, lh, lc], i) => <rect key={nm} x={0} y={180 - lh / 4320 * 180} width={lw / 7680 * 320} height={lh / 4320 * 180} fill={lc} fillOpacity={i === k ? 0.55 : 0.08} stroke={lc} strokeWidth={i === k ? 3 : 1} />)}
    </svg>
    <div className="seg" style={{ marginTop: 10 }}>{list.map(([nm], i) => <button key={nm} className={`chip ${i === k ? 'on' : ''}`} onClick={() => setK(i)}>{nm}</button>)}</div>
    <p style={{ marginTop: 8 }}><b style={{ color: c }}>{n}</b> = {fmt(w)} × {fmt(h)} = <b>{fmt(w * h)}</b> pixels</p>
  </>
}
function FpsDemo() {
  const [fps, setFps] = useState(5)
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let raf = 0, last = 0
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop)
      if (t - last < 1000 / fps) return
      last = t
      const ctx = prep(cv.current, s.w, s.h, s.dpr); if (!ctx) return
      ctx.fillStyle = '#0d1430'; ctx.fillRect(0, 0, s.w, s.h)
      const p = (t / 2000) % 1, x = (p < 0.5 ? p * 2 : 2 - p * 2) * (s.w - 40) + 20
      ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(x, s.h / 2, 16, 0, 7); ctx.fill()
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [fps, s])
  return <>
    <div ref={ref} className="fig" style={{ aspectRatio: '3 / 1' }}><canvas ref={cv} /></div>
    <div className="seg" style={{ marginTop: 10 }}>{[2, 5, 15, 30, 60].map(f => <button key={f} className={`chip ${fps === f ? 'on' : ''}`} onClick={() => setFps(f)}>{f} FPS</button>)}</div>
    <p className="small muted">Low FPS looks jumpy; high FPS looks smooth. (Your screen's refresh rate is the top limit.)</p>
  </>
}
function LcdOledDemo() {
  const [kind, setKind] = useState<'lcd' | 'oled'>('lcd')
  const el = useCanvas((ctx, w, h) => {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h)
    if (kind === 'lcd') { const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.7); g.addColorStop(0, '#1d1f2a'); g.addColorStop(1, '#14151c'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h) }
    // night sky: stars and a moon
    for (let i = 0; i < 40; i++) { const x = ((i * 97) % 100) / 100 * w, y = ((i * 57) % 100) / 100 * h * 0.8; ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 2, 2) }
    ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.32, h * 0.14, 0, 7); ctx.fill()
    if (kind === 'lcd') { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.arc(w * 0.72, h * 0.32, h * 0.3, 0, 7); ctx.fill() }
    ctx.fillStyle = '#ffd447'; ctx.font = '800 14px Nunito, sans-serif'; ctx.fillText(kind === 'lcd' ? 'LCD: black is dark grey' : 'OLED: black pixels are OFF', 10, h - 12)
  }, [kind], '16 / 9')
  return <>{el}
    <div className="seg" style={{ marginTop: 10 }}>
      <button className={`chip ${kind === 'lcd' ? 'on' : ''}`} onClick={() => setKind('lcd')}>LCD</button>
      <button className={`chip ${kind === 'oled' ? 'on' : ''}`} onClick={() => setKind('oled')}>OLED</button>
    </div>
    <svg viewBox="0 0 320 120" style={{ width: '100%', height: 'auto', marginTop: 10 }} role="img" aria-label={kind === 'lcd' ? 'LCD layers: backlight, shutters, color filters' : 'OLED: each subpixel makes its own light'}>
      {kind === 'lcd' ? <>
        <rect x="10" y="88" width="300" height="20" rx="4" fill="#fff8d0" /><text x="160" y="103" textAnchor="middle" fontSize="12" fontWeight="800" fill="#333">Backlight (always on)</text>
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={14 + i * 33} y="56" width="28" height="20" rx="3" fill={i % 3 === 1 ? '#666' : '#ccc'} />)}
        <text x="160" y="50" textAnchor="middle" fontSize="12" fontWeight="800" fill="#aab6da">Liquid-crystal shutters open or close</text>
        {Array.from({ length: 9 }, (_, i) => <rect key={i} x={14 + i * 33} y="10" width="28" height="20" rx="3" fill={['#ff4d5e', '#3ee07a', '#4a8bff'][i % 3]} />)}
      </> : <>
        {Array.from({ length: 9 }, (_, i) => <g key={i}><rect x={14 + i * 33} y="30" width="28" height="50" rx="4" fill={['#ff4d5e', '#3ee07a', '#4a8bff'][i % 3]} opacity={i > 5 ? 0.12 : 1} /></g>)}
        <text x="160" y="104" textAnchor="middle" fontSize="12" fontWeight="800" fill="#aab6da">Each subpixel glows by itself — or switches fully off</text>
      </>}
    </svg>
  </>
}

const TERMS: Term[] = [
  { id: 'pixel', word: 'Pixel', say: 'PIK-sul', def: <>The tiniest dot of color on a screen. Pictures are made of thousands or millions of pixels in rows and columns.</>, more: <>The word comes from "<b>pic</b>ture <b>el</b>ement".</>, Demo: PixelDemo },
  { id: 'subpixel', word: 'Subpixel', def: <>Each pixel is made of three even tinier lights: one <b style={{ color: 'var(--r)' }}>red</b>, one <b style={{ color: 'var(--g)' }}>green</b> and one <b style={{ color: '#7fb0ff' }}>blue</b>. They are subpixels.</>, more: <>Real screens use different shapes and layouts. This drawing is a simplified model.</>, Demo: SubpixelDemo },
  { id: 'rgb', word: 'RGB', def: <>Short for <b>Red, Green, Blue</b> — the three colors of light screens mix to make every other color.</>, more: <>Light adds together: red + green light = yellow. That's different from paint!</>, Demo: RgbDemo },
  { id: 'resolution', word: 'Resolution', def: <>How many pixels a picture or screen has, written as <b>width × height</b> — like 1920 × 1080.</>, more: <>More pixels can show finer details, like tiny letters.</>, Demo: ResolutionDemo },
  { id: 'brightness', word: 'Brightness', def: <>How strongly a light is shining. On screens, each subpixel's brightness goes from <b>0</b> (off) to <b>255</b> (full).</>, more: <>Changing brightness of the three lights changes the color you see.</>, Demo: BrightnessDemo },
  { id: 'depth', word: 'Color depth', def: <>How many brightness steps each light can have. More steps = smoother colors without stripes.</>, more: <>It's measured in <b>bits</b>. 8 bits = 256 steps, which gives 16,777,216 colors.</>, Demo: DepthDemo },
  { id: 'density', word: 'Pixel density', def: <>How tightly pixels are packed together on a screen. High density means tiny pixels you can't see.</>, more: <>Two screens with the same resolution can have different density if one is bigger.</>, Demo: DensityDemo },
  { id: 'ppi', word: 'PPI', say: 'pee-pee-eye', def: <><b>Pixels per inch</b>: how many pixels fit in a line one inch long. It's how we measure pixel density.</>, more: <>Phones have about 400–500 PPI. Big TVs have less than 100, but you sit far away.</>, Demo: PpiDemo },
  { id: 'standards', word: 'HD, Full HD, 4K, 8K', def: <>Names for common resolutions. <b>HD</b> 1280 × 720, <b>Full HD</b> 1920 × 1080, <b>4K</b> 3840 × 2160, <b>8K</b> 7680 × 4320.</>, more: <>"4K" means about 4 thousand pixels across. 4K has 4× the pixels of Full HD.</>, Demo: StandardsDemo },
  { id: 'fps', word: 'FPS and refresh rate', def: <><b>FPS</b> (frames per second) = how many new pictures a video or game makes each second. <b>Refresh rate</b> (in <b>Hz</b>) = how many times per second the screen redraws itself.</>, more: <>Movies are usually 24 FPS. Many screens refresh at 60 Hz or 120 Hz.</>, Demo: FpsDemo },
  { id: 'lcd', word: 'LCD and OLED', def: <><b>LCD</b> screens have a light behind them that is always on, with tiny shutters that block or let light through. <b>OLED</b> screens have pixels that make their own light.</>, more: <>OLED pixels can switch completely off, so black looks really black.</>, Demo: LcdOledDemo },
]

export default function Dictionary({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [i, setI] = useState(0)
  const t = TERMS[i]
  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="dict-list" role="tablist" aria-label="Words">
        {TERMS.map((x, k) => <button key={x.id} role="tab" aria-selected={k === i} className={`chip ${k === i ? 'on' : ''}`} onClick={() => setI(k)}>{x.word}</button>)}
      </div>
      <div className="card term-card" style={{ marginTop: 16 }} role="tabpanel">
        <div className="explain">
          <h2>{t.word}</h2>
          {t.say && <p className="muted small">Say it: <i>{t.say}</i></p>}
          <p style={{ fontSize: 19 }}>{t.def}</p>
          <div className="note"><span>{t.more}</span></div>
          <div className="row" style={{ marginTop: 'auto' }}>
            <button className="btn" onClick={() => setI((i - 1 + TERMS.length) % TERMS.length)}>◂ Previous</button>
            <button className="btn primary" onClick={() => setI((i + 1) % TERMS.length)}>Next ▸</button>
          </div>
        </div>
        <div key={t.id}><t.Demo /></div>
      </div>
    </>
  )
}
