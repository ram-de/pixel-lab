import { useEffect, useMemo, useRef, useState } from 'react'
import type { Section } from '../App'
import { LightsButton } from '../components/LightsButton'
import { Icon, Note, Slider, TopBar } from '../components/ui'
import { PANEL, showFrame, useLights } from '../lib/lights'
import { getProgress, updateProgress } from '../lib/store'
import { prep, useSize } from '../lib/util'

// "Make It Move": draw on a 16 × 16 grid (the size of the light panel), then animate it.
// Two ideas kids can mix: MOTION (the same picture drawn in a new place each frame) and
// FRAMES (a flip-book of slightly different pictures).

type Px = (string | null)[]
export type Motion = 'none' | 'left' | 'right' | 'up' | 'down' | 'bounce'
const N = PANEL, CELLS = N * N
const MAX_FRAMES = 8
const PALETTE = ['#FF3355', '#FF8C00', '#FFD447', '#3EE07A', '#00C8FF', '#4A6BFF', '#A77BFF', '#FF69B4', '#FFFFFF', '#8B4513', '#808080', '#000000']
const MOTIONS: { id: Motion; label: string }[] = [
  { id: 'none', label: '✋ Stay' }, { id: 'left', label: '⬅️ Left' }, { id: 'right', label: '➡️ Right' },
  { id: 'up', label: '⬆️ Up' }, { id: 'down', label: '⬇️ Down' }, { id: 'bounce', label: '⚽ Bounce' },
]

const blank = (): Px => Array(CELLS).fill(null)

/** A little fish with a flapping tail, swimming left, so the first Play does something fun. */
function starterFrames(): Px[] {
  const pic = (rows: string[]) => {
    const map: Record<string, string> = { O: '#FF8C00', W: '#FFFFFF', K: '#000000', Y: '#FFD447' }
    const out = blank()
    rows.forEach((r, y) => [...r].forEach((c, x) => { if (map[c]) out[(y + 5) * N + x] = map[c] }))
    return out
  }
  return [
    pic(['....OOOOO.......', '..OOOYOOOOO..OO.', '.OOWKOYOOOOOOOO.', '.OOOOOYOOOOOOO..', '..OOOYOOOOO..OO.', '....OOOOO.......']),
    pic(['....OOOOO.......', '..OOOYOOOOO.....', '.OOWKOYOOOOOOOOO', '.OOOOOYOOOOOOOOO', '..OOOYOOOOO.....', '....OOOOO.......']),
  ]
}

const mod = (a: number, n: number) => ((a % n) + n) % n
/** Back and forth between lo and hi, one step per tick. */
function pingPong(t: number, lo: number, hi: number) {
  const span = hi - lo
  if (span <= 0) return lo
  const p = mod(t, 2 * span)
  return lo + (p <= span ? p : 2 * span - p)
}

/** The picture shown at tick t: frame (t mod frames) moved by the chosen motion. */
function frameAt(frames: Px[], motion: Motion, t: number): Px {
  const base = frames[mod(t, frames.length)]
  if (motion === 'none') return base
  let dx = 0, dy = 0, wrap = true
  if (motion === 'left') dx = -t
  else if (motion === 'right') dx = t
  else if (motion === 'up') dy = -t
  else if (motion === 'down') dy = t
  else {
    // Bounce: keep the drawing inside the screen, moving diagonally and turning at the edges.
    let minX = N, maxX = -1, minY = N, maxY = -1
    for (const f of frames) f.forEach((c, i) => { if (c) { const x = i % N, y = (i / N) | 0; minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y) } })
    if (maxX < 0) return base
    dx = pingPong(t + minX, 0, N - 1 - maxX + minX) - minX
    dy = pingPong(Math.round(t * 0.7) + minY, 0, N - 1 - maxY + minY) - minY
    wrap = false
  }
  const out = blank()
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let sx = x - dx, sy = y - dy
    if (wrap) { sx = mod(sx, N); sy = mod(sy, N) } else if (sx < 0 || sy < 0 || sx >= N || sy >= N) continue
    out[y * N + x] = base[sy * N + sx]
  }
  return out
}

const toHex6 = (px: Px) => px.map(c => (c ? c.replace('#', '').toUpperCase() : '000000'))

export default function MakeItMove({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [saved] = useState(() => getProgress().moveDraft)
  const [frames, setFrames] = useState<Px[]>(() => saved?.frames ?? starterFrames())
  const [cur, setCur] = useState(0)
  const [motion, setMotion] = useState<Motion>(saved?.motion ?? 'left')
  const [fps, setFps] = useState(saved?.fps ?? 5)
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [color, setColor] = useState('#FF3355')
  const [erase, setErase] = useState(false)
  const [ghost, setGhost] = useState(true)
  const [onPanel, setOnPanel] = useState(false)
  const lights = useLights()

  // Save the animation on this device.
  useEffect(() => {
    const id = setTimeout(() => updateProgress(p => ({ ...p, moveDraft: { frames, motion, fps } })), 400)
    return () => clearTimeout(id)
  }, [frames, motion, fps])

  // Play: one tick per frame.
  useEffect(() => {
    if (!playing) return
    const id = setInterval(() => setT(v => v + 1), 1000 / fps)
    return () => clearInterval(id)
  }, [playing, fps])

  const shown = useMemo(() => (playing ? frameAt(frames, motion, t) : frames[cur]), [playing, frames, motion, t, cur])
  useEffect(() => { if (onPanel && lights.on) showFrame(toHex6(shown)) }, [onPanel, lights.on, shown])

  const paint = (i: number) => {
    const val = erase ? null : color
    setFrames(fs => { if (fs[cur][i] === val) return fs; const c = fs.slice(); c[cur] = c[cur].slice(); c[cur][i] = val; return c })
  }
  const addFrame = () => {
    if (frames.length >= MAX_FRAMES) return
    setFrames(fs => [...fs.slice(0, cur + 1), fs[cur].slice(), ...fs.slice(cur + 1)]) // a copy to change a little
    setCur(c => c + 1)
  }
  const deleteFrame = () => {
    if (frames.length <= 1) { setFrames([blank()]); return }
    setFrames(fs => fs.filter((_, k) => k !== cur))
    setCur(c => Math.max(0, c - 1))
  }
  const clearFrame = () => setFrames(fs => { const c = fs.slice(); c[cur] = blank(); return c })
  const startOver = () => { setPlaying(false); setFrames(starterFrames()); setCur(0); setMotion('left'); setT(0) }

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            <Grid px={shown} ghost={!playing && ghost && cur > 0 ? frames[cur - 1] : null} drawing={!playing} onPaint={paint} />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn primary" style={{ minHeight: 56, fontSize: 18, padding: '0 24px' }} onClick={() => { setT(0); setPlaying(p => !p) }}>
                <Icon name={playing ? 'pause' : 'play'} size={22} color="#fff" />{playing ? 'Stop' : 'Play'}
              </button>
              <LightsButton on={onPanel} onChange={setOnPanel} />
            </div>
            {playing && <p className="small muted" style={{ marginTop: 8 }}>Press Stop to draw again.</p>}
          </div>
          <div className="card">
            <h3>Frames <span className="muted small">({frames.length} of {MAX_FRAMES})</span></h3>
            <div className="seg" aria-label="Frames" style={{ marginBottom: 10 }}>
              {frames.map((f, k) => (
                <button key={k} onClick={() => { setPlaying(false); setCur(k) }} aria-label={`Frame ${k + 1}`} aria-pressed={k === cur}
                  style={{ width: 64, padding: 3, borderRadius: 12, background: 'var(--bg2)', border: k === cur && !playing ? '3px solid var(--y)' : '2px solid #ffffff20' }}>
                  <Thumb px={f} />
                  <span className="small" style={{ fontWeight: 800 }}>{k + 1}</span>
                </button>
              ))}
            </div>
            <div className="row">
              <button className="btn" onClick={addFrame} disabled={frames.length >= MAX_FRAMES}>＋ New frame</button>
              <button className="btn" onClick={deleteFrame}><Icon name="trash" size={20} />Delete frame</button>
              <button className={`btn ${ghost ? 'on' : ''}`} onClick={() => setGhost(g => !g)}>👻 Ghost</button>
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>A new frame starts as a copy. Change it a little, like moving a tail, then press Play!</p>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Draw</h3>
            <div className="seg" aria-label="Colors">
              {PALETTE.map(c => (
                <button key={c} onClick={() => { setColor(c); setErase(false) }} aria-label={`Color ${c}`}
                  style={{ width: 48, height: 48, borderRadius: 12, background: c, border: !erase && color === c ? '4px solid var(--y)' : '2px solid #ffffff30' }} />
              ))}
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className={`btn ${erase ? 'on' : ''}`} onClick={() => setErase(e => !e)}><Icon name="eraser" size={22} />Eraser</button>
              <button className="btn" onClick={clearFrame}><Icon name="trash" size={22} />Clear frame</button>
              <button className="btn" onClick={startOver}>🐟 Start over</button>
            </div>
          </div>
          <div className="card">
            <h3>Make it move</h3>
            <div className="seg" role="radiogroup" aria-label="How it moves">
              {MOTIONS.map(m => (
                <button key={m.id} role="radio" aria-checked={motion === m.id} className={`chip ${motion === m.id ? 'on' : ''}`}
                  style={{ minHeight: 52, fontSize: 17 }} onClick={() => { setMotion(m.id); setT(0) }}>{m.label}</button>
              ))}
            </div>
            <Slider label="Speed (frames per second)" value={fps} min={1} max={12} onChange={setFps} display={`${fps} FPS`} color="#ff9a3d" track="linear-gradient(90deg,#33416e,#ff9a3d)" />
            {onPanel && lights.on && fps > 8 && <p className="small muted">The lights show up to 8 pictures each second, so they skip some frames at this speed.</p>}
          </div>
          <div className="card explain">
            <h4>How do things move on a screen?</h4>
            <p><b>Moving:</b> the screen draws the same picture again, one pixel further along, many times each second.</p>
            <p><b>Frames:</b> like a flip-book, each frame is a slightly different picture. Show them quickly and your brain sees motion!</p>
            <Note>Try a slow speed (1 or 2) to see each step, then a fast one to see smooth motion.</Note>
          </div>
        </div>
      </div>
    </>
  )
}

/** The 16 × 16 drawing grid. Drag to draw; while playing it just shows the animation. */
function Grid({ px, ghost, drawing, onPaint }: { px: Px; ghost: Px | null; drawing: boolean; onPaint: (i: number) => void }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const down = useRef(false)
  const last = useRef<number | null>(null)

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    const cell = s.w / N
    for (let i = 0; i < CELLS; i++) {
      const x = i % N, y = (i / N) | 0
      ctx.fillStyle = px[i] ?? ((x + y) % 2 ? '#222d52' : '#1a2344')
      ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5)
      if (!px[i] && ghost?.[i]) { ctx.globalAlpha = 0.28; ctx.fillStyle = ghost[i]!; ctx.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5); ctx.globalAlpha = 1 }
    }
    if (drawing) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1; ctx.beginPath()
      for (let i = 0; i <= N; i++) { ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, s.h); ctx.moveTo(0, i * cell); ctx.lineTo(s.w, i * cell) }
      ctx.stroke()
    }
  }, [px, ghost, drawing, s])

  const cellAt = (e: React.PointerEvent) => {
    const r = cv.current!.getBoundingClientRect()
    const x = Math.floor((e.clientX - r.left) / r.width * N), y = Math.floor((e.clientY - r.top) / r.height * N)
    return x < 0 || y < 0 || x >= N || y >= N ? null : y * N + x
  }
  const line = (a: number, b: number) => {
    let x0 = a % N, y0 = (a / N) | 0
    const x1 = b % N, y1 = (b / N) | 0
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    for (;;) {
      onPaint(y0 * N + x0)
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) { err += dy; x0 += sx }
      if (e2 <= dx) { err += dx; y0 += sy }
    }
  }

  return (
    <div ref={ref} className="fig" style={{ aspectRatio: '1 / 1', maxWidth: 'min(100%, 64vh)', margin: '0 auto', cursor: drawing ? 'crosshair' : 'default' }}
      onPointerDown={e => { if (!drawing) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const i = cellAt(e); if (i === null) return; down.current = true; last.current = i; onPaint(i) }}
      onPointerMove={e => { if (!down.current) return; const i = cellAt(e); if (i === null || i === last.current) return; line(last.current ?? i, i); last.current = i }}
      onPointerUp={() => { down.current = false; last.current = null }} onPointerCancel={() => { down.current = false; last.current = null }}
      role="img" aria-label={drawing ? 'Drawing grid, 16 by 16 pixels' : 'Your animation playing'}>
      <canvas ref={cv} />
      <span className="tag">16 × 16</span>
    </div>
  )
}

function Thumb({ px }: { px: Px }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = cv.current; if (!c) return
    const x = c.getContext('2d')!
    x.fillStyle = '#1a2344'; x.fillRect(0, 0, N, N)
    px.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(i % N, (i / N) | 0, 1, 1) } })
  }, [px])
  return <canvas ref={cv} width={N} height={N} style={{ width: '100%', aspectRatio: '1 / 1', imageRendering: 'pixelated', borderRadius: 8, display: 'block' }} />
}
