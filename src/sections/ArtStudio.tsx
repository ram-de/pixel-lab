import { useEffect, useRef, useState } from 'react'
import type { Section } from '../App'
import { Icon, LightsDot, SimNote, Slider, TopBar } from '../components/ui'
import { sendPicture, showPixels, useLights } from '../lib/lights'
import { getDownloads, saveFile } from '../lib/host'
import { getProgress, updateProgress, useProgress, type Artwork } from '../lib/store'
import { clamp, drawSubpixels, fromHex, makeCanvas, prep, rgb, toHex, useSize } from '../lib/util'

type Px = (string | null)[]
type Tool = 'pencil' | 'eraser' | 'fill'
interface Snap { size: number; pixels: Px }
const SIZES = [8, 16, 32, 64]
const PALETTE = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#00FFFF', '#FF00FF',
  '#FF8C00', '#8C00FF', '#FF69B4', '#8B4513', '#808080', '#2E8B57', '#87CEEB', '#FFD9B3']

const blankPx = (n: number): Px => Array(n * n).fill(null)

/** A friendly starter picture so the canvas isn't empty the first time. */
function starter(): Snap {
  const rows = ['................', '................', '...RRR....RRR...', '..RRRRR..RRRRR..', '.RRWRRRRRRRRRRR.', '.RWWRRRRRRRRRRR.', '.RRRRRRRRRRRRRR.', '..RRRRRRRRRRRR..', '...RRRRRRRRRR...', '....RRRRRRRR....', '.....RRRRRR.....', '......RRRR......', '.......RR.......', '................', '................', '................']
  const map: Record<string, string> = { R: '#FF3355', W: '#FFFFFF' }
  return { size: 16, pixels: rows.join('').split('').map(c => map[c] ?? null) }
}

function toCanvas(size: number, px: Px, scale = 1) {
  const c = makeCanvas(size * scale, size * scale)
  const x = c.getContext('2d')!
  px.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect((i % size) * scale, Math.floor(i / size) * scale, scale, scale) } })
  return c
}

export default function ArtStudio({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const progress = useProgress()
  const init = useRef<Snap>(getProgress().artDraft ?? starter())
  const [size, setSize] = useState(init.current.size)
  const [px, setPx] = useState<Px>(init.current.pixels)
  const [col, setCol] = useState({ r: 255, g: 51, b: 85 })
  const [tool, setTool] = useState<Tool>('pencil')
  const [micro, setMicro] = useState(false)
  const [mzoom, setMzoom] = useState(3)
  const [showGrid, setShowGrid] = useState(true)
  const [undo, setUndo] = useState<Snap[]>([])
  const [redo, setRedo] = useState<Snap[]>([])
  const [recent, setRecent] = useState<string[]>([])
  const [toast, setToast] = useState('')
  const [ltoast, setLtoast] = useState('')
  const [exportImg, setExportImg] = useState<string | null>(null)
  const [hasDl, setHasDl] = useState(false)
  const hex = toHex(col.r, col.g, col.b)
  const lights = useLights()
  const [mirror, setMirror] = useState(lights.on)
  const live = mirror && lights.on

  // Lights mode: every change to the drawing shows up on the real panel (throttled in lights.ts).
  useEffect(() => { if (live) showPixels(px, size) }, [live, px, size])

  useEffect(() => { getDownloads().then(d => setHasDl(!!d)) }, [])
  // autosave the current drawing
  useEffect(() => {
    const id = setTimeout(() => updateProgress(p => ({ ...p, artDraft: { size, pixels: px } })), 400)
    return () => clearTimeout(id)
  }, [size, px])
  useEffect(() => { if (!ltoast) return; const id = setTimeout(() => setLtoast(''), 2400); return () => clearTimeout(id) }, [ltoast])
  useEffect(() => { if (!toast) return; const id = setTimeout(() => setToast(''), 2400); return () => clearTimeout(id) }, [toast])

  const snapshot = () => { setUndo(u => [...u.slice(-99), { size, pixels: px }]); setRedo([]) }
  const doUndo = () => { const last = undo[undo.length - 1]; if (!last) return; setRedo(r => [...r, { size, pixels: px }]); setUndo(u => u.slice(0, -1)); setSize(last.size); setPx(last.pixels) }
  const doRedo = () => { const last = redo[redo.length - 1]; if (!last) return; setUndo(u => [...u, { size, pixels: px }]); setRedo(r => r.slice(0, -1)); setSize(last.size); setPx(last.pixels) }
  const clear = () => { snapshot(); setPx(blankPx(size)) }
  const changeSize = (n: number) => {
    if (n === size) return
    snapshot()
    // keep the drawing: resample it into the new grid
    const out = blankPx(n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = px[Math.floor(y * size / n) * size + Math.floor(x * size / n)]
    setSize(n); setPx(out)
  }
  const pickColor = (h: string) => { const [r, g, b] = fromHex(h); setCol({ r, g, b }); if (tool === 'eraser') setTool('pencil') }
  const rememberColor = () => setRecent(r => [hex, ...r.filter(c => c !== hex)].slice(0, 8))

  const saveToGallery = () => {
    const n = progress.art.length + 1
    const art: Artwork = { id: String(Date.now()), name: `Artwork ${n}`, size, pixels: px, savedAt: Date.now() }
    updateProgress(p => ({ ...p, art: [art, ...p.art].slice(0, 30) }))
    setToast('Saved to your gallery on this device ✓')
  }
  const doExport = async () => {
    const scale = Math.max(1, Math.floor(1024 / size))
    const c = toCanvas(size, px, scale)
    const blob = await new Promise<Blob | null>(res => c.toBlob(res, 'image/png'))
    if (!blob) return
    const result = await saveFile(`pixel-art-${size}x${size}.png`, blob)
    if (result === 'saved') setToast('Picture exported ✓')
    else if (result === 'declined') setToast('Export cancelled')
    else setExportImg(c.toDataURL('image/png'))
  }

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            <div className="row" style={{ marginBottom: 10 }}>
              <div className="seg">{SIZES.map(n => <button key={n} className={`chip ${size === n ? 'on' : ''}`} onClick={() => changeSize(n)}>{n} × {n}</button>)}</div>
              <span className="grow" />
              <button className={`btn ${micro ? 'on' : ''}`} onClick={() => setMicro(m => !m)}><Icon name="microscope" size={22} />Microscope</button>
            </div>
            <div className="row" style={{ marginBottom: 10 }}>
              <button className={`btn ${live ? 'on' : ''}`} aria-pressed={live}
                onClick={() => { if (!lights.on) { setLtoast('First turn on the lights in Settings ⚙️'); return } setMirror(m => !m) }}>
                {lights.on && <LightsDot status={lights.status} />}<Icon name="bulb" size={22} />Lights
              </button>
              <button className="btn" disabled={!lights.on} onClick={() => { sendPicture(px, size); setLtoast('Picture sent to the lights ✓') }}>
                <Icon name="send" size={22} />Send picture
              </button>
              {live && size !== 16 && <span className="small muted">The panel is 16 × 16, so your {size} × {size} picture is resized to fit.</span>}
            </div>
            {ltoast && <p className="small" style={{ margin: '0 0 10px', color: 'var(--g)', fontWeight: 800 }} role="status">{ltoast}</p>}
            <Board size={size} px={px} setPx={setPx} tool={tool} color={hex} micro={micro} mzoom={mzoom} grid={showGrid}
              onStroke={() => { snapshot(); rememberColor() }} onPick={pickColor} />
            {micro && <Slider label="Microscope zoom" value={mzoom} min={1} max={16} step={0.5} onChange={setMzoom} display={`${mzoom}×`} color="#5fe6f5" />}
            {micro && <p className="small muted" style={{ marginTop: 4 }}>Drag to look around. Painting is paused in microscope mode.</p>}
          </div>
          {micro && <SimNote />}
        </div>
        <div className="stack">
          <div className="card">
            <div className="row" style={{ marginBottom: 12 }}>
              {([['pencil', 'Paint'], ['eraser', 'Eraser'], ['fill', 'Fill']] as [Tool, string][]).map(([t, l]) => (
                <button key={t} className={`btn ${tool === t ? 'on' : ''}`} onClick={() => setTool(t)} aria-pressed={tool === t}><Icon name={t} size={22} />{l}</button>
              ))}
            </div>
            <div className="row">
              <button className="btn" onClick={doUndo} disabled={!undo.length} aria-label="Undo"><Icon name="undo" size={22} />Undo</button>
              <button className="btn" onClick={doRedo} disabled={!redo.length} aria-label="Redo"><Icon name="redo" size={22} />Redo</button>
              <button className="btn" onClick={clear}><Icon name="trash" size={22} />Clear</button>
              <button className={`btn ${showGrid ? 'on' : ''}`} onClick={() => setShowGrid(g => !g)}>Grid</button>
            </div>
          </div>
          <div className="card">
            <div className="row" style={{ marginBottom: 8 }}>
              <div className="swatch-big" style={{ background: rgb(col.r, col.g, col.b), minHeight: 56, width: 56, flex: 'none' }} aria-hidden />
              <div><b>Color</b><div className="code">{hex}</div></div>
            </div>
            <Slider label={<span style={{ color: 'var(--r)' }}>Red</span>} value={col.r} min={0} max={255} onChange={v => setCol(c => ({ ...c, r: v }))} color="#ff4d5e" track="linear-gradient(90deg,#000,#ff2a2a)" />
            <Slider label={<span style={{ color: 'var(--g)' }}>Green</span>} value={col.g} min={0} max={255} onChange={v => setCol(c => ({ ...c, g: v }))} color="#3ee07a" track="linear-gradient(90deg,#000,#22ff55)" />
            <Slider label={<span style={{ color: '#7fb0ff' }}>Blue</span>} value={col.b} min={0} max={255} onChange={v => setCol(c => ({ ...c, b: v }))} color="#4a8bff" track="linear-gradient(90deg,#000,#3a6bff)" />
            <div className="seg" aria-label="Palette">
              {PALETTE.map(c => <button key={c} onClick={() => pickColor(c)} aria-label={`Color ${c}`} style={{ width: 44, height: 44, borderRadius: 12, background: c, border: c === hex ? '3px solid var(--y)' : '2px solid #ffffff30' }} />)}
            </div>
            {recent.length > 0 && <>
              <p className="small muted" style={{ margin: '10px 0 6px' }}>Recently used</p>
              <div className="seg">{recent.map(c => <button key={c} onClick={() => pickColor(c)} aria-label={`Color ${c}`} style={{ width: 36, height: 36, borderRadius: 10, background: c, border: '2px solid #ffffff30' }} />)}</div>
            </>}
            <p className="small muted" style={{ marginTop: 10 }}>Tip: long-press or right-click a pixel to pick up its color.</p>
          </div>
          <div className="card">
            <div className="row">
              <button className="btn primary" onClick={saveToGallery}><Icon name="save" size={22} />Save</button>
              <button className="btn" onClick={doExport}><Icon name="download" size={22} />Export PNG</button>
            </div>
            {toast && <p className="small" style={{ marginTop: 10, color: 'var(--g)', fontWeight: 800 }} role="status">{toast}</p>}
            <h3 style={{ margin: '16px 0 10px', fontSize: 19 }}>My gallery</h3>
            {progress.art.length === 0 ? <p className="small muted">Your saved artworks will appear here.</p> : (
              <div className="gallery">
                {progress.art.map(a => (
                  <div key={a.id} style={{ position: 'relative' }}>
                    <button onClick={() => { snapshot(); setSize(a.size); setPx(a.pixels) }} aria-label={`Open ${a.name}`} style={{ width: '100%' }}>
                      <Thumb art={a} />
                    </button>
                    <button onClick={() => updateProgress(p => ({ ...p, art: p.art.filter(x => x.id !== a.id) }))} aria-label={`Delete ${a.name}`}
                      style={{ position: 'absolute', top: -6, right: -6, width: 28, height: 28, borderRadius: 99, border: 0, background: 'var(--panel2)', fontWeight: 800 }}>×</button>
                  </div>
                ))}
              </div>
            )}
            {!hasDl && <p className="small muted" style={{ marginTop: 10 }}>Export makes a big PNG of your art you can keep.</p>}
          </div>
        </div>
      </div>
      {exportImg && (
        <div className="modal-bg" onClick={() => setExportImg(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Your picture is ready!</h3>
            <p className="muted">Press and hold (or right-click) the picture and choose <b>Save image</b>.</p>
            <img src={exportImg} alt="Your exported pixel art" style={{ width: '100%', imageRendering: 'pixelated', borderRadius: 12, background: '#fff' }} />
            <button className="btn" style={{ marginTop: 12 }} onClick={() => setExportImg(null)}>Close</button>
          </div>
        </div>
      )}
    </>
  )
}

function Thumb({ art }: { art: Artwork }) {
  const [src, setSrc] = useState('')
  useEffect(() => { setSrc(toCanvas(art.size, art.pixels, Math.max(1, Math.floor(64 / art.size))).toDataURL()) }, [art])
  return src ? <img src={src} alt={art.name} style={{ background: 'repeating-conic-gradient(#2a3866 0 25%, #33447a 0 50%) 0 0/16px 16px' }} /> : null
}

function Board(props: {
  size: number; px: Px; setPx: (f: (p: Px) => Px) => void; tool: Tool; color: string; micro: boolean; mzoom: number; grid: boolean
  onStroke: () => void; onPick: (hex: string) => void
}) {
  const { size, px, setPx, tool, color, micro, mzoom, grid, onStroke, onPick } = props
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const [pan, setPan] = useState({ x: 0.5, y: 0.5 })
  const last = useRef<number | null>(null)
  const drawing = useRef(false)
  const press = useRef<number | null>(null)

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    const z = micro ? mzoom : 1
    const cell = (s.w / size) * z
    const ox = micro ? s.w / 2 - pan.x * size * cell : 0, oy = micro ? s.h / 2 - pan.y * size * cell : 0
    ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, s.w, s.h)
    for (let i = 0; i < px.length; i++) {
      const x = i % size, y = Math.floor(i / size)
      const X = ox + x * cell, Y = oy + y * cell
      if (X > s.w || Y > s.h || X + cell < 0 || Y + cell < 0) continue
      const c = px[i]
      if (micro) {
        const [r, g, b] = c ? fromHex(c) : [0, 0, 0]
        drawSubpixels(ctx, X, Y, cell, r, g, b, cell > 50)
      } else if (c) { ctx.fillStyle = c; ctx.fillRect(X, Y, cell + 0.5, cell + 0.5) }
      else { ctx.fillStyle = (x + y) % 2 ? '#222d52' : '#1a2344'; ctx.fillRect(X, Y, cell + 0.5, cell + 0.5) }
    }
    if (!micro && grid && cell >= 6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 0; i <= size; i++) { ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, s.h); ctx.moveTo(0, i * cell); ctx.lineTo(s.w, i * cell) }
      ctx.stroke()
    }
  }, [s, size, px, micro, mzoom, pan, grid])

  const cellAt = (e: React.PointerEvent) => {
    const rc = cv.current!.getBoundingClientRect()
    const x = Math.floor((e.clientX - rc.left) / rc.width * size), y = Math.floor((e.clientY - rc.top) / rc.height * size)
    if (x < 0 || y < 0 || x >= size || y >= size) return null
    return y * size + x
  }
  const paintLine = (a: number, b: number) => {
    const val = tool === 'eraser' ? null : color
    setPx(p => {
      const out = p.slice()
      let x0 = a % size, y0 = Math.floor(a / size)
      const x1 = b % size, y1 = Math.floor(b / size)
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1
      let err = dx + dy
      for (;;) {
        out[y0 * size + x0] = val
        if (x0 === x1 && y0 === y1) break
        const e2 = 2 * err
        if (e2 >= dy) { err += dy; x0 += sx }
        if (e2 <= dx) { err += dx; y0 += sy }
      }
      return out
    })
  }
  const flood = (i: number) => {
    setPx(p => {
      const target = p[i]
      if (target === color) return p
      const out = p.slice()
      const stack = [i]
      while (stack.length) {
        const k = stack.pop()!
        if (out[k] !== target) continue
        out[k] = color
        const x = k % size
        if (x > 0) stack.push(k - 1)
        if (x < size - 1) stack.push(k + 1)
        if (k >= size) stack.push(k - size)
        if (k < size * (size - 1)) stack.push(k + size)
      }
      return out
    })
  }
  const panStart = useRef<{ x: number; y: number; px: number; py: number } | null>(null)

  return (
    <div ref={ref} className="fig" style={{ aspectRatio: '1 / 1', cursor: micro ? 'grab' : 'crosshair', maxWidth: 'min(100%, 70vh)', margin: '0 auto' }}
      onContextMenu={e => { e.preventDefault(); const i = cellAt(e as unknown as React.PointerEvent); if (i !== null && px[i]) onPick(px[i]!) }}
      onPointerDown={e => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        if (micro) { panStart.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y }; return }
        if (e.button === 2) return
        const i = cellAt(e); if (i === null) return
        onStroke()
        if (tool === 'fill') { flood(i); return }
        drawing.current = true; last.current = i; paintLine(i, i)
        // long press = pick color
        const old = px[i]
        press.current = window.setTimeout(() => {
          press.current = null; drawing.current = false
          setPx(p => { const o = p.slice(); o[i] = old; return o })
          if (old) onPick(old)
        }, 650)
      }}
      onPointerMove={e => {
        if (micro && panStart.current) {
          const d = panStart.current, span = size * (s.w / size) * mzoom
          setPan({ x: clamp(d.px - (e.clientX - d.x) / span, 0, 1), y: clamp(d.py - (e.clientY - d.y) / span, 0, 1) })
          return
        }
        if (!drawing.current) return
        const i = cellAt(e); if (i === null || i === last.current) return
        if (press.current) { clearTimeout(press.current); press.current = null }
        paintLine(last.current ?? i, i); last.current = i
      }}
      onPointerUp={() => { drawing.current = false; last.current = null; panStart.current = null; if (press.current) { clearTimeout(press.current); press.current = null } }}
      onPointerCancel={() => { drawing.current = false; panStart.current = null }}
      role="img" aria-label={`Drawing canvas, ${size} by ${size} pixels`}>
      <canvas ref={cv} />
    </div>
  )
}
