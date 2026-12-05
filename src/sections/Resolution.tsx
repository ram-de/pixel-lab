import { useEffect, useMemo, useRef, useState } from 'react'
import type { Section } from '../App'
import { Note, Slider, TopBar } from '../components/ui'
import { renderScene } from '../lib/scenes'
import PanelDemo from './PanelDemo'
import { clamp, fmt, makeCanvas, prep, useSize, words } from '../lib/util'

const MAXW = 3840, MAXH = 2160
const PRESETS: [string, number, number][] = [
  ['8 × 8', 8, 8], ['32 × 18', 32, 18], ['64 × 36', 64, 36], ['160 × 90', 160, 90], ['320 × 180', 320, 180],
  ['640 × 360', 640, 360], ['HD 1280 × 720', 1280, 720], ['Full HD 1920 × 1080', 1920, 1080], ['4K 3840 × 2160', 3840, 2160],
]
// Width grows on a log scale; height keeps the 16:9 shape (but never below 8, so we start at 8 × 8).
const heightFor = (w: number) => Math.max(Math.round(w * 9 / 16), Math.min(w, 8))
const tToW = (t: number) => Math.round(8 * Math.pow(MAXW / 8, t / 1000))
const resToT = (w: number) => Math.round((Math.log(w / 8) / Math.log(MAXW / 8)) * 1000)

// One detailed original picture, rendered once at 4K, plus a chain of halved copies
// (each step averages 2 × 2 pixels) so we can downsample quickly and correctly.
let chain: HTMLCanvasElement[] | null = null
function getChain() {
  if (chain) return chain
  let master: HTMLCanvasElement
  try { master = renderScene('landscape', MAXW, MAXH) } catch { master = renderScene('landscape', 1920, 1080) }
  const list = [master]
  let cur = master
  while (cur.width > 16) {
    const c = makeCanvas(Math.max(1, Math.floor(cur.width / 2)), Math.max(1, Math.floor(cur.height / 2)))
    const x = c.getContext('2d')!
    x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
    x.drawImage(cur, 0, 0, c.width, c.height)
    list.push(c); cur = c
  }
  chain = list
  return list
}
function downsampleTo(w: number, h: number) {
  const ch = getChain()
  if (w >= ch[0].width && h >= ch[0].height) return ch[0]
  // smallest copy that is still at least as big as the target in both directions
  let src = ch[0]
  for (const c of ch) if (c.width >= w && c.height >= h) src = c
  const out = makeCanvas(w, h)
  const x = out.getContext('2d')!
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'
  x.drawImage(src, 0, 0, w, h)
  return out
}

const LADYBUG = { x: 389 / 1600, y: 786 / 900 }
const SIGN = { x: 616 / 1600, y: 756 / 900 }

export default function Resolution({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [w, setW] = useState(64)
  const [ready, setReady] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState({ x: 0.5, y: 0.5 })
  const [grid, setGrid] = useState(true)
  const [compare, setCompare] = useState(false)
  const h = heightFor(w)

  useEffect(() => { const id = setTimeout(() => { getChain(); setReady(true) }, 30); return () => clearTimeout(id) }, [])
  const low = useMemo(() => (ready ? downsampleTo(w, h) : null), [ready, w, h])
  const high = useMemo(() => (ready ? getChain()[0] : null), [ready])

  const total = w * h
  const view = { zoom, center, setCenter, setZoom, grid }
  const look = (p: { x: number; y: number }, z: number) => { setCenter(p); setZoom(z) }

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            {!ready && <div className="fig" style={{ aspectRatio: '16 / 9', display: 'grid', placeItems: 'center' }}><span className="muted">Painting a 4K picture…</span></div>}
            {ready && !compare && <View src={low} label={`${fmt(w)} × ${fmt(h)}`} {...view} big />}
            {ready && compare && (
              <div className="bench even" style={{ gap: 10 }}>
                <View src={low} label={`Low: ${fmt(w)} × ${fmt(h)}`} {...view} />
                <View src={high} label="High: 3840 × 2160" {...view} />
              </div>
            )}
            <div className="row" style={{ marginTop: 10 }}>
              <button className={`btn ${compare ? 'on' : ''}`} onClick={() => setCompare(c => !c)}>Side by side</button>
              <button className={`btn ${grid ? 'on' : ''}`} onClick={() => setGrid(g => !g)}>Pixel borders</button>
              <button className="btn" onClick={() => look(LADYBUG, 24)}>🐞 Find the ladybug</button>
              <button className="btn" onClick={() => look(SIGN, 10)}>Read the sign</button>
              <button className="btn" onClick={() => look({ x: 0.5, y: 0.5 }, 1)}>Whole picture</button>
            </div>
            <Slider label="Zoom" value={zoom} min={1} max={64} step={0.5} onChange={setZoom} display={`${zoom}×`} color="#5fe6f5" />
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Resolution</h3>
            <Slider label="Pixels" value={resToT(w)} min={0} max={1000} onChange={t => setW(tToW(t))} display={`${fmt(w)} × ${fmt(h)}`} color="#3ee07a" track="linear-gradient(90deg,#33416e,#3ee07a)" aria="Resolution" />
            <div className="seg">
              {PRESETS.map(([n, pw]) => <button key={n} className={`chip ${w === pw ? 'on' : ''}`} onClick={() => setW(pw)}>{n}</button>)}
            </div>
            <div className="stat-grid" style={{ marginTop: 14 }}>
              <div className="stat"><div className="lbl">Width</div><div className="val">{fmt(w)}</div></div>
              <div className="stat"><div className="lbl">Height</div><div className="val">{fmt(h)}</div></div>
              <div className="stat" style={{ gridColumn: '1 / -1' }}><div className="lbl">Total pixels ({fmt(w)} × {fmt(h)})</div><div className="val">{fmt(total)}</div><div className="small muted">{total >= 1e4 ? `${words(total)} · ` : ''}{(total / (MAXW * MAXH) * 100).toFixed(total < 83000 ? 3 : 1)}% of 4K</div></div>
            </div>
          </div>
          <div className="card explain">
            <h4>Why do more pixels show more detail?</h4>
            <p>Each pixel can only be <b>one color</b>. With only 8 × 8 pixels, the whole sky, sun and mountains must squeeze into 64 squares — tiny things like the ladybug simply disappear!</p>
            <p>With more pixels, each one covers a <b>smaller piece</b> of the scene, so small details like letters on the sign get their own pixels.</p>
            <Note>This lab really shrinks the 4K picture: each small pixel is the <b>average color</b> of the big pixels it covers. When you zoom in, we turn smoothing off so you see the true square pixels.</Note>
          </div>
        </div>
      </div>
      <PanelDemo />
    </>
  )
}

function View(props: {
  src: HTMLCanvasElement | null; label: string; zoom: number; center: { x: number; y: number }
  setCenter: (c: { x: number; y: number }) => void; setZoom: (z: number) => void; grid: boolean; big?: boolean
}) {
  const { src, label, zoom, center, setCenter, setZoom, grid } = props
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  // view rectangle in normalised picture coordinates
  const vw = 1 / zoom, vh = 1 / zoom
  const cx = clamp(center.x, vw / 2, 1 - vw / 2), cy = clamp(center.y, vh / 2, 1 - vh / 2)

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx || !src) return
    const sw = src.width, sh = src.height
    const sx = (cx - vw / 2) * sw, sy = (cy - vh / 2) * sh
    const cellX = s.w / (vw * sw), cellY = s.h / (vh * sh) // CSS px per source pixel
    // Smoothing only when shrinking (many pixels per dot). When magnifying, show hard square pixels.
    ctx.imageSmoothingEnabled = cellX * s.dpr < 1
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, s.w, s.h)
    ctx.drawImage(src, sx, sy, vw * sw, vh * sh, 0, 0, s.w, s.h)
    if (grid && cellX >= 5 && cellY >= 5) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = cellX > 30 ? 2 : 1
      ctx.beginPath()
      for (let x = Math.ceil(sx); x <= sx + vw * sw; x++) { const X = (x - sx) * cellX; ctx.moveTo(X, 0); ctx.lineTo(X, s.h) }
      for (let y = Math.ceil(sy); y <= sy + vh * sh; y++) { const Y = (y - sy) * cellY; ctx.moveTo(0, Y); ctx.lineTo(s.w, Y) }
      ctx.stroke()
    }
  }, [src, s, cx, cy, vw, vh, grid])

  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null)
  const shown = src ? Math.min(src.width, Math.round(s.w * s.dpr * zoom)) : 0
  return (
    <div ref={ref} className="fig" style={{ aspectRatio: '16 / 9', cursor: zoom > 1 ? 'grab' : 'default' }}
      onWheel={e => setZoom(clamp(Math.round(zoom * Math.pow(1.002, -e.deltaY) * 2) / 2, 1, 64))}
      onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, cx, cy } }}
      onPointerMove={e => {
        const d = drag.current; if (!d || !s.w) return
        setCenter({ x: clamp(d.cx - (e.clientX - d.x) / s.w * vw, vw / 2, 1 - vw / 2), y: clamp(d.cy - (e.clientY - d.y) / s.h * vh, vh / 2, 1 - vh / 2) })
      }}
      onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }}
      role="img" aria-label={`Landscape picture at ${label}`}>
      <canvas ref={cv} />
      <span className="tag">{label}</span>
      {src && src.width > shown && zoom === 1 && props.big && <span className="tag r">Zoom in to see all the pixels</span>}
    </div>
  )
}
