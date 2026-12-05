import { useCallback, useEffect, useRef, useState } from 'react'
import type { Section } from '../App'
import { Icon, SimNote, Slider, TopBar } from '../components/ui'
import { SCENES, renderScene, type SceneKind } from '../lib/scenes'
import { clamp, drawSubpixels, fmt, makeCanvas, prep, rgb, textOn, toHex, useSize } from '../lib/util'

const IW = 240, IH = 135 // sample pictures: 240 × 135 pixels (small, so pixels show up sooner)
const ZOOMS = [1, 5, 20, 100, 400, 1000]
const zToSlider = (z: number) => Math.round((Math.log(z) / Math.log(1000)) * 1000)
const sliderToZ = (v: number) => Math.pow(1000, v / 1000)

interface Img { cv: HTMLCanvasElement; data: ImageData; name: string }

function fromCanvas(cv: HTMLCanvasElement, name: string): Img {
  const data = cv.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, cv.width, cv.height)
  return { cv, data, name }
}

export default function Microscope({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [kind, setKind] = useState<SceneKind | 'photo'>('landscape')
  const img = useRef<Img | null>(null)
  const [ver, setVer] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [center, setCenter] = useState({ x: IW / 2, y: IH / 2 })
  const [sel, setSel] = useState({ x: 120, y: 60 })
  const [err, setErr] = useState('')

  const loadScene = useCallback((k: SceneKind) => {
    const big = renderScene(k, IW * 4, IH * 4)
    const small = makeCanvas(IW, IH)
    const x = small.getContext('2d', { willReadFrequently: true })!
    x.imageSmoothingQuality = 'high'
    x.drawImage(big, 0, 0, IW, IH)
    img.current = fromCanvas(small, SCENES.find(s => s.id === k)!.name)
    setCenter({ x: IW / 2, y: IH / 2 }); setZoom(1)
    setSel({ x: Math.floor(IW / 2), y: Math.floor(IH / 2) })
    setVer(v => v + 1)
  }, [])
  useEffect(() => { loadScene('landscape') }, [loadScene])

  const onUpload = async (f: File | undefined) => {
    if (!f) return
    setErr('')
    try {
      const url = URL.createObjectURL(f)
      const im = new Image()
      await new Promise<void>((res, rej) => { im.onload = () => res(); im.onerror = () => rej(new Error('load')); im.src = url })
      const s = Math.min(1, 320 / Math.max(im.naturalWidth, im.naturalHeight))
      const w = Math.max(1, Math.round(im.naturalWidth * s)), h = Math.max(1, Math.round(im.naturalHeight * s))
      const cv = makeCanvas(w, h)
      const x = cv.getContext('2d', { willReadFrequently: true })!
      x.imageSmoothingQuality = 'high'
      x.drawImage(im, 0, 0, w, h)
      URL.revokeObjectURL(url)
      img.current = fromCanvas(cv, 'Your photo')
      setKind('photo'); setZoom(1); setCenter({ x: w / 2, y: h / 2 }); setSel({ x: Math.floor(w / 2), y: Math.floor(h / 2) }); setVer(v => v + 1)
    } catch { setErr("Hmm, that file didn't open as a picture. Try a JPG or PNG photo.") }
  }

  const I = img.current
  const W = I?.cv.width ?? IW, H = I?.cv.height ?? IH
  const sx = clamp(sel.x, 0, W - 1), sy = clamp(sel.y, 0, H - 1)
  const k = (sy * W + sx) * 4
  const px = I ? [I.data.data[k], I.data.data[k + 1], I.data.data[k + 2]] : [0, 0, 0]

  const setPixel = (ch: 0 | 1 | 2, v: number) => {
    if (!I) return
    I.data.data[k + ch] = v
    I.cv.getContext('2d')!.putImageData(I.data, 0, 0)
    setVer(x => x + 1)
  }

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            <div className="seg" style={{ marginBottom: 10 }}>
              {SCENES.map(s => <button key={s.id} className={`chip ${kind === s.id ? 'on' : ''}`} onClick={() => { setKind(s.id); loadScene(s.id) }}>{s.name}</button>)}
              <label className={`chip ${kind === 'photo' ? 'on' : ''}`} style={{ cursor: 'pointer' }}>
                <Icon name="upload" size={18} />My photo
                <input type="file" accept="image/*" hidden onChange={e => { onUpload(e.target.files?.[0]); e.target.value = '' }} />
              </label>
            </div>
            {err && <p style={{ color: 'var(--r)' }}>{err}</p>}
            <Scope img={I} ver={ver} zoom={zoom} setZoom={setZoom} center={center} setCenter={setCenter} sel={{ x: sx, y: sy }} setSel={setSel} />
            <div className="row" style={{ marginTop: 10 }}>
              {ZOOMS.map(z => <button key={z} className={`chip ${Math.abs(zoom - z) / z < 0.03 ? 'on' : ''}`} onClick={() => { setZoom(z); setCenter({ x: sx + 0.5, y: sy + 0.5 }) }}>{z}×</button>)}
            </div>
            <Slider label="Zoom" value={zToSlider(zoom)} min={0} max={1000} onChange={v => setZoom(sliderToZ(v))} display={`${zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}×`} color="#5fe6f5" aria="Zoom level" />
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Selected pixel</h3>
            <div className="row" style={{ alignItems: 'stretch' }}>
              <div className="swatch-big grow" style={{ background: rgb(px[0], px[1], px[2]), color: textOn(px[0], px[1], px[2]), minHeight: 90, fontSize: 18 }}>
                {toHex(px[0], px[1], px[2])}
              </div>
              <div className="stat" style={{ flex: '1 1 140px' }}>
                <div className="lbl">Position</div>
                <div className="val">x {sx}, y {sy}</div>
                <div className="lbl">Picture size</div>
                <div className="small"><b>{W} × {H}</b> = {fmt(W * H)} pixels</div>
              </div>
            </div>
            <p className="small muted" style={{ margin: '10px 0 4px' }}>Tap the picture to pick a pixel. Drag the sliders to repaint it!</p>
            <Slider label={<span style={{ color: 'var(--r)' }}>Red</span>} value={px[0]} min={0} max={255} onChange={v => setPixel(0, v)} color="#ff4d5e" track="linear-gradient(90deg,#000,#ff2a2a)" />
            <Slider label={<span style={{ color: 'var(--g)' }}>Green</span>} value={px[1]} min={0} max={255} onChange={v => setPixel(1, v)} color="#3ee07a" track="linear-gradient(90deg,#000,#22ff55)" />
            <Slider label={<span style={{ color: '#7fb0ff' }}>Blue</span>} value={px[2]} min={0} max={255} onChange={v => setPixel(2, v)} color="#4a8bff" track="linear-gradient(90deg,#000,#3a6bff)" />
            {kind !== 'photo' && <button className="btn" onClick={() => loadScene(kind)}>Reset picture</button>}
          </div>
          <div className="card explain">
            <h4>What are you seeing?</h4>
            <Stage zoom={zoom} />
            <p>Every picture on a screen is made of tiny squares called <b>pixels</b>. Each pixel shows just <b>one</b> color.</p>
            <p>Zoom far enough and each pixel splits into three little lights — <b style={{ color: 'var(--r)' }}>red</b>, <b style={{ color: 'var(--g)' }}>green</b> and <b style={{ color: '#7fb0ff' }}>blue</b>. They are called <b>subpixels</b>.</p>
          </div>
          <SimNote />
        </div>
      </div>
    </>
  )
}

function Stage({ zoom }: { zoom: number }) {
  const steps = [
    { at: 1, t: 'The whole picture' },
    { at: 4, t: 'Edges start to look blocky' },
    { at: 10, t: 'You can see single pixels' },
    { at: 40, t: 'Each pixel shows its R, G, B lights' },
    { at: 250, t: 'Reading the numbers inside each pixel' },
    { at: 700, t: "You're inside one single pixel!" },
  ]
  let cur = 0
  steps.forEach((s, i) => { if (zoom >= s.at) cur = i })
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      {steps.map((s, i) => (
        <div key={i} className="small" style={{ display: 'flex', gap: 8, alignItems: 'center', color: i === cur ? 'var(--ink)' : 'var(--muted)', fontWeight: i === cur ? 800 : 500 }}>
          <span style={{ width: 12, height: 12, borderRadius: 4, background: i <= cur ? ['#ff4d5e', '#ff9a3d', '#ffd447', '#3ee07a', '#4a8bff', '#a77bff'][i] : '#33416e', flex: 'none' }} />
          {s.at}× — {s.t}
        </div>
      ))}
    </div>
  )
}

function Scope(props: {
  img: Img | null; ver: number; zoom: number; setZoom: (z: number) => void
  center: { x: number; y: number }; setCenter: (c: { x: number; y: number }) => void
  sel: { x: number; y: number }; setSel: (s: { x: number; y: number }) => void
}) {
  const { img, ver, zoom, setZoom, center, setCenter, sel, setSel } = props
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const W = img?.cv.width ?? IW, H = img?.cv.height ?? IH
  const fit = s.w && s.h ? Math.min(s.w / W, s.h / H) : 1
  const cell = fit * zoom
  // keep the center inside the picture
  const half = { x: s.w / 2 / cell, y: s.h / 2 / cell }
  const cx = zoom <= 1 ? W / 2 : clamp(center.x, Math.min(half.x, W / 2), Math.max(W - half.x, W / 2))
  const cy = zoom <= 1 ? H / 2 : clamp(center.y, Math.min(half.y, H / 2), Math.max(H - half.y, H / 2))

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx || !img) return
    ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, s.w, s.h)
    const ox = s.w / 2 - cx * cell, oy = s.h / 2 - cy * cell // screen position of image (0,0)
    const x0 = Math.max(0, Math.floor(-ox / cell)), y0 = Math.max(0, Math.floor(-oy / cell))
    const x1 = Math.min(W, Math.ceil((s.w - ox) / cell)), y1 = Math.min(H, Math.ceil((s.h - oy) / cell))
    const d = img.data.data
    if (cell < 6) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(img.cv, ox, oy, W * cell, H * cell)
    } else {
      const sub = cell >= 22
      const gap = cell >= 10 ? Math.max(1, cell * 0.04) : 0
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const k = (y * W + x) * 4
        const r = d[k], g = d[k + 1], b = d[k + 2]
        const X = ox + x * cell, Y = oy + y * cell
        if (sub) {
          drawSubpixels(ctx, X, Y, cell, r, g, b, cell > 60)
          // fade the "seen from afar" colour over the subpixels while they first appear
          const fade = clamp(1 - (cell - 22) / 40, 0, 1)
          if (fade > 0) { ctx.fillStyle = `rgba(${r},${g},${b},${fade * 0.8})`; ctx.fillRect(X, Y, cell, cell) }
        } else {
          ctx.fillStyle = rgb(r, g, b)
          ctx.fillRect(X + gap / 2, Y + gap / 2, cell - gap, cell - gap)
        }
        if (cell >= 150) {
          const fs = clamp(cell * 0.09, 12, 40)
          ctx.font = `800 ${fs}px Nunito, sans-serif`; ctx.textAlign = 'center'
          const vals = [r, g, b]
          for (let i = 0; i < 3; i++) {
            const tx = X + cell * (i + 0.5) / 3, ty = Y + cell * 0.5
            if (tx < -50 || tx > s.w + 50) continue
            ctx.fillStyle = 'rgba(0,0,0,0.6)'
            ctx.beginPath(); ctx.roundRect(tx - fs * 1.2, ty - fs * 0.9, fs * 2.4, fs * 1.3, fs * 0.3); ctx.fill()
            ctx.fillStyle = '#fff'; ctx.fillText(String(vals[i]), tx, ty + fs * 0.2)
          }
        }
      }
      if (cell >= 6 && cell < 22) {
        ctx.strokeStyle = 'rgba(7,11,24,0.6)'; ctx.lineWidth = 1
        ctx.beginPath()
        for (let x = x0; x <= x1; x++) { ctx.moveTo(ox + x * cell, Math.max(0, oy)); ctx.lineTo(ox + x * cell, Math.min(s.h, oy + H * cell)) }
        for (let y = y0; y <= y1; y++) { ctx.moveTo(Math.max(0, ox), oy + y * cell); ctx.lineTo(Math.min(s.w, ox + W * cell), oy + y * cell) }
        ctx.stroke()
      }
    }
    // selection marker
    const SX = ox + sel.x * cell, SY = oy + sel.y * cell
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffd447'
    if (cell < 10) {
      ctx.beginPath(); ctx.arc(SX + cell / 2, SY + cell / 2, 14, 0, Math.PI * 2); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(SX + cell / 2 - 22, SY + cell / 2); ctx.lineTo(SX + cell / 2 - 8, SY + cell / 2); ctx.moveTo(SX + cell / 2 + 8, SY + cell / 2); ctx.lineTo(SX + cell / 2 + 22, SY + cell / 2)
      ctx.moveTo(SX + cell / 2, SY + cell / 2 - 22); ctx.lineTo(SX + cell / 2, SY + cell / 2 - 8); ctx.moveTo(SX + cell / 2, SY + cell / 2 + 8); ctx.lineTo(SX + cell / 2, SY + cell / 2 + 22); ctx.stroke()
    } else {
      ctx.lineWidth = clamp(cell * 0.05, 3, 10)
      ctx.strokeRect(SX, SY, cell, cell)
    }
  }, [img, ver, s, cell, cx, cy, sel, W, H])

  // pointer: tap = select (and centre on it), drag = pan, pinch = zoom
  const pts = useRef(new Map<number, { x: number; y: number }>())
  const start = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean; dist: number; zoom: number } | null>(null)
  const toImg = (clientX: number, clientY: number) => {
    const rc = cv.current!.getBoundingClientRect()
    return { x: cx + (clientX - rc.left - s.w / 2) / cell, y: cy + (clientY - rc.top - s.h / 2) / cell }
  }
  const zoomTo = (z: number) => setZoom(clamp(z, 1, 1000))

  return (
    <div ref={ref} className="fig" style={{ aspectRatio: `${W} / ${H}`, maxHeight: '62vh', cursor: zoom > 1 ? 'grab' : 'crosshair', margin: '0 auto' }}
      onWheel={e => { zoomTo(zoom * Math.pow(1.0015, -e.deltaY)) }}
      onPointerDown={e => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const arr = [...pts.current.values()]
        const dist = arr.length > 1 ? Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) : 0
        start.current = { x: e.clientX, y: e.clientY, cx, cy, moved: arr.length > 1, dist, zoom }
      }}
      onPointerMove={e => {
        if (!pts.current.has(e.pointerId) || !start.current) return
        pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const st = start.current
        const arr = [...pts.current.values()]
        if (arr.length > 1 && st.dist > 0) {
          const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y)
          zoomTo(st.zoom * (d / st.dist)); st.moved = true; return
        }
        const dx = e.clientX - st.x, dy = e.clientY - st.y
        if (Math.hypot(dx, dy) > 6) st.moved = true
        if (st.moved && zoom > 1) setCenter({ x: st.cx - dx / cell, y: st.cy - dy / cell })
      }}
      onPointerUp={e => {
        const st = start.current
        pts.current.delete(e.pointerId)
        if (st && !st.moved && pts.current.size === 0) {
          const p = toImg(e.clientX, e.clientY)
          if (p.x >= 0 && p.y >= 0 && p.x < W && p.y < H) {
            const nx = Math.floor(p.x), ny = Math.floor(p.y)
            setSel({ x: nx, y: ny })
            if (cell < 40) setCenter({ x: nx + 0.5, y: ny + 0.5 })
          }
        }
        if (pts.current.size === 0) start.current = null
      }}
      onPointerCancel={e => { pts.current.delete(e.pointerId); start.current = null }}
      role="img" aria-label={`Microscope view of ${img?.name ?? 'picture'} at ${Math.round(zoom)} times zoom`}>
      <canvas ref={cv} />
      <span className="tag">{img?.name}</span>
      <span className="tag r">{zoom < 10 ? zoom.toFixed(1) : Math.round(zoom)}× · 1 pixel = {cell < 10 ? cell.toFixed(1) : fmt(cell)} dots</span>
    </div>
  )
}
