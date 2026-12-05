import { useEffect, useRef, useState } from 'react'
import type { Section } from '../App'
import { Icon, Note, Slider, TopBar } from '../components/ui'
import { fmt, makeCanvas, prep, useSize } from '../lib/util'
import { LightsButton } from '../components/LightsButton'
import { PANEL, showFrame, useLights } from '../lib/lights'

/** The 16 × 16 panel is square, so it shows a square window of the frame that follows the ball. */
function toPanel(f: HTMLCanvasElement, s: Sim) {
  const side = f.height
  const sx = Math.max(0, Math.min(f.width - side, s.x * side - side / 2))
  const c = makeCanvas(PANEL, PANEL)
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
  x.drawImage(f, sx, 0, side, side, 0, 0, PANEL, PANEL)
  const d = x.getImageData(0, 0, PANEL, PANEL).data
  const out: string[] = []
  for (let i = 0; i < PANEL * PANEL; i++) out.push(((d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2]).toString(16).padStart(6, '0').toUpperCase())
  return out
}

const RES = { chunky: [48, 27], smooth: [192, 108] } as const
type ResK = keyof typeof RES

interface Sim { x: number; y: number; vx: number; vy: number; a: number }
const G = 2.2 // gravity in "screen heights per second²"

function step(s: Sim, dt: number) {
  s.vy += G * dt
  s.x += s.vx * dt; s.y += s.vy * dt
  s.a += s.vx * dt * 9
  const r = 0.11
  if (s.y > 1 - 0.1 - r) { s.y = 1 - 0.1 - r; s.vy = -Math.abs(s.vy) }
  if (s.x > 16 / 9 - r) { s.x = 16 / 9 - r; s.vx = -Math.abs(s.vx) }
  if (s.x < r) { s.x = r; s.vx = Math.abs(s.vx) }
}

function drawFrame(c: HTMLCanvasElement, s: Sim) {
  const x = c.getContext('2d', { willReadFrequently: true })!
  const W = c.width, H = c.height, u = H // 1 unit = screen height
  const sky = x.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#4a8bff'); sky.addColorStop(1, '#a9d8ff')
  x.fillStyle = sky; x.fillRect(0, 0, W, H)
  x.fillStyle = '#fff'; x.beginPath(); x.arc(W * 0.2, H * 0.22, H * 0.07, 0, 7); x.arc(W * 0.26, H * 0.2, H * 0.09, 0, 7); x.arc(W * 0.32, H * 0.23, H * 0.06, 0, 7); x.fill()
  x.fillStyle = '#3ec34f'; x.fillRect(0, H * 0.9, W, H * 0.1)
  x.fillStyle = '#2f9e3d'; for (let i = 0; i < W; i += Math.max(2, W / 24)) x.fillRect(i, H * 0.9, Math.max(1, W / 48), H * 0.1)
  // shadow
  const r = 0.11 * u
  const lift = (1 - 0.1) * u - s.y * u - r
  x.fillStyle = `rgba(0,0,0,${0.35 - Math.min(0.3, lift / u)})`
  x.beginPath(); x.ellipse(s.x * u, H * 0.92, r * (1 - Math.min(0.5, lift / u)), r * 0.25, 0, 0, 7); x.fill()
  // ball
  x.save(); x.translate(s.x * u, s.y * u); x.rotate(s.a)
  x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill()
  x.fillStyle = '#16182a'
  const pent = (px: number, py: number, sz: number) => { x.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; x.lineTo(px + Math.cos(a) * sz, py + Math.sin(a) * sz) } x.fill() }
  x.save(); x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip()
  pent(0, 0, r * 0.32)
  for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; pent(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.28) }
  x.restore(); x.restore()
}

export default function Motion({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [fps, setFps] = useState(12)
  const [playing, setPlaying] = useState(true)
  const [res, setRes] = useState<ResK>('chunky')
  const [showChanged, setShowChanged] = useState(true)
  const [stats, setStats] = useState({ shown: 0, hz: 60, changed: 0, frame: 0 })
  const [ref, sz] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const strip = useRef<HTMLCanvasElement>(null)
  const sim = useRef<Sim>({ x: 0.3, y: 0.3, vx: 0.55, vy: 0, a: 0 })
  const frames = useRef<HTMLCanvasElement[]>([])
  const prev = useRef<Uint8ClampedArray | null>(null)
  const changed = useRef<Uint8Array | null>(null)
  const fpsRef = useRef(fps); fpsRef.current = fps
  const stepOnce = useRef<() => void>(() => {})
  const playingRef = useRef(playing); playingRef.current = playing
  const showChangedRef = useRef(showChanged); showChangedRef.current = showChanged
  const lights = useLights()
  const [onPanel, setOnPanel] = useState(false)
  const panelRef = useRef(false); panelRef.current = onPanel && lights.on

  useEffect(() => {
    const [W, H] = RES[res]
    prev.current = null
    frames.current = []
    let raf = 0, lastT = performance.now(), acc = 0, simT = performance.now()
    let shownCount = 0, frameNo = 0, secStart = performance.now()
    const deltas: number[] = []
    let hz = 60

    const render = (big: boolean) => {
      const f = makeCanvas(W, H)
      drawFrame(f, sim.current)
      const data = f.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, W, H).data
      const ch = new Uint8Array(W * H)
      let n = 0
      if (prev.current) for (let i = 0; i < W * H; i++) {
        const k = i * 4
        if (Math.abs(data[k] - prev.current[k]) + Math.abs(data[k + 1] - prev.current[k + 1]) + Math.abs(data[k + 2] - prev.current[k + 2]) > 24) { ch[i] = 1; n++ }
      }
      prev.current = data; changed.current = ch
      frames.current = [...frames.current.slice(-5), f]
      frameNo++
      if (panelRef.current) showFrame(toPanel(f, sim.current)) // the lights update at most ~8 times a second at home
      paint(f, big)
      return n
    }
    const paint = (f: HTMLCanvasElement, _big: boolean) => {
      const c = cv.current
      const r = c?.getBoundingClientRect()
      if (!c || !r || !r.width) return
      const dpr = Math.min(window.devicePixelRatio || 1, 3)
      const ctx = prep(c, r.width, r.height, dpr)!
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(f, 0, 0, r.width, r.height)
      const cw = r.width / W, chh = r.height / H
      if (cw >= 5) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1; ctx.beginPath()
        for (let i = 0; i <= W; i++) { ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, r.height) }
        for (let j = 0; j <= H; j++) { ctx.moveTo(0, j * chh); ctx.lineTo(r.width, j * chh) }
        ctx.stroke()
      }
      if (showChangedRef.current && changed.current) {
        ctx.strokeStyle = '#ffd447'; ctx.lineWidth = Math.max(1, Math.min(cw, chh) * 0.14)
        const ch = changed.current
        for (let i = 0; i < ch.length; i++) if (ch[i]) ctx.strokeRect((i % W) * cw + 1, Math.floor(i / W) * chh + 1, cw - 2, chh - 2)
      }
      // filmstrip
      const s = strip.current, sr = s?.getBoundingClientRect()
      if (s && sr && sr.width) {
        const sctx = prep(s, sr.width, sr.height, dpr)!
        sctx.clearRect(0, 0, sr.width, sr.height)
        const n = 6, gap = 6, fw = (sr.width - gap * (n - 1)) / n, fh = fw * 9 / 16
        sctx.imageSmoothingEnabled = false
        frames.current.forEach((fr, i) => {
          const off = n - frames.current.length
          const X = (i + off) * (fw + gap)
          sctx.drawImage(fr, X, 0, fw, fh)
          sctx.fillStyle = i === frames.current.length - 1 ? '#ffd447' : '#aab6da'
          sctx.font = '800 12px Nunito, sans-serif'; sctx.textAlign = 'center'
          sctx.fillText(i === frames.current.length - 1 ? 'now' : `${i - frames.current.length + 1}`, X + fw / 2, fh + 15)
        })
      }
    }
    let changedCount = 0
    stepOnce.current = () => { step(sim.current, 1 / fpsRef.current); changedCount = render(true); setStats(s => ({ ...s, changed: changedCount, frame: frameNo })) }

    const loop = (t: number) => {
      const dt = t - lastT; lastT = t
      if (dt > 0 && dt < 100) { deltas.push(dt); if (deltas.length > 60) deltas.shift() }
      if (playingRef.current) {
        acc += dt
        const interval = 1000 / fpsRef.current
        if (acc >= interval) {
          acc = acc % interval
          // advance the "real world" ball to now, then take a snapshot = one frame
          const simDt = Math.min(0.25, (t - simT) / 1000)
          simT = t
          for (let k = 0; k < 4; k++) step(sim.current, simDt / 4)
          changedCount = render(false)
          shownCount++
        }
      } else simT = t
      if (t - secStart >= 1000) {
        const sorted = [...deltas].sort((a, b) => a - b)
        const med = sorted[Math.floor(sorted.length / 2)] || 16.7
        hz = Math.round(1000 / med)
        setStats({ shown: Math.round(shownCount * 1000 / (t - secStart)), hz, changed: changedCount, frame: frameNo })
        shownCount = 0; secStart = t
      }
      raf = requestAnimationFrame(loop)
    }
    render(false)
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [res, sz.w])

  const [W, H] = RES[res]
  const capped = fps > stats.hz

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            <div ref={ref} className="fig pixelated" style={{ aspectRatio: '16 / 9' }} role="img" aria-label="A pixel football bouncing">
              <canvas ref={cv} />
              <span className="tag">{W} × {H} pixels</span>
              <span className="tag r">Frame {fmt(stats.frame)}</span>
            </div>
            <p className="small muted" style={{ margin: '10px 2px 6px' }}>The last 6 frames, like a flip-book:</p>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '6 / 0.75' }}>
              <canvas ref={strip} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn primary" onClick={() => setPlaying(p => !p)}><Icon name={playing ? 'pause' : 'play'} size={20} color="#fff" />{playing ? 'Pause' : 'Play'}</button>
              <button className="btn" onClick={() => { setPlaying(false); stepOnce.current() }}>Next frame ▸</button>
              <button className={`btn ${showChanged ? 'on' : ''}`} onClick={() => setShowChanged(v => !v)}>Show changed pixels</button>
              <button className={`btn ${res === 'smooth' ? 'on' : ''}`} onClick={() => setRes(r => r === 'chunky' ? 'smooth' : 'chunky')}>More pixels</button>
              <LightsButton on={onPanel} onChange={setOnPanel} label="Play on lights" />
            </div>
            {onPanel && lights.on && <p className="small muted" style={{ marginTop: 8 }}>The lights can show about {lights.settings.mode === 'mqtt' ? 3 : 8} new pictures each second, so higher frame rates look the same there.</p>}
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Frame rate</h3>
            <Slider label="Frames per second (FPS)" value={fps} min={1} max={120} onChange={setFps} display={`${fps} FPS`} color="#ff9a3d" track="linear-gradient(90deg,#33416e,#ff9a3d)" />
            <div className="seg">{[1, 5, 12, 24, 30, 60, 120].map(f => <button key={f} className={`chip ${fps === f ? 'on' : ''}`} onClick={() => setFps(f)}>{f}</button>)}</div>
            <div className="stat-grid" style={{ marginTop: 12 }}>
              <div className="stat"><div className="lbl">New pictures each second</div><div className="val">{playing ? stats.shown : 0}</div></div>
              <div className="stat"><div className="lbl">Your screen refreshes</div><div className="val">≈ {stats.hz} Hz</div></div>
              <div className="stat"><div className="lbl">Pixels changed last frame</div><div className="val">{fmt(stats.changed)}</div><div className="small muted">of {fmt(W * H)}</div></div>
            </div>
            {capped && <p className="small" style={{ color: 'var(--y)', marginTop: 10 }}>Your screen can only show about {stats.hz} new pictures each second, so it can't show all {fps} frames!</p>}
          </div>
          <div className="card explain">
            <h4>How do pictures move?</h4>
            <p>They don't really move! The screen shows one still picture (a <b>frame</b>), then quickly changes some pixels to show the next one. Only the <b style={{ color: 'var(--y)' }}>yellow-outlined</b> pixels changed color.</p>
            <p>Show the frames fast enough and your brain blends them into smooth motion. Try 1 FPS, then 60 FPS!</p>
            <h4>FPS vs Hz</h4>
            <p><b>FPS</b> (frames per second) is how many <b>new pictures</b> a game or video makes each second.</p>
            <p><b>Hz</b> (hertz) is how many times the <b>screen refreshes</b> — redraws itself — each second. A 60 Hz screen refreshes 60 times a second.</p>
            <Note>If a game makes 120 FPS but the screen is 60 Hz, you only see 60 of them. If the game makes 10 FPS on a 60 Hz screen, the screen just shows each picture 6 times.</Note>
          </div>
        </div>
      </div>
    </>
  )
}
