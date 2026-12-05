import { useEffect, useRef, useState } from 'react'
import type { Section } from '../App'
import { Note, Slider, TopBar } from '../components/ui'
import { clamp, fmt, prep, useSize, words } from '../lib/util'

const logS = (max: number) => ({
  to: (v: number) => Math.round(Math.pow(max, v / 1000)),
  from: (n: number) => Math.round((Math.log(Math.max(1, n)) / Math.log(max)) * 1000),
})
const HS = logS(7680), VS = logS(4320)

const STANDARDS = [
  { n: 'HD', w: 1280, h: 720, c: '#ff4d5e' },
  { n: 'Full HD', w: 1920, h: 1080, c: '#3ee07a' },
  { n: '4K', w: 3840, h: 2160, c: '#4a8bff' },
  { n: '8K', w: 7680, h: 4320, c: '#a77bff' },
]
const DEVICES = [
  { n: 'Phone', d: 6.1, w: 2556, h: 1179, e: '📱' },
  { n: 'Tablet (11-inch iPad)', d: 10.9, w: 2360, h: 1640, e: '📲' },
  { n: 'Laptop', d: 14.2, w: 3024, h: 1964, e: '💻' },
  { n: 'Computer monitor (4K)', d: 27, w: 3840, h: 2160, e: '🖥️' },
  { n: 'Big TV (4K)', d: 65, w: 3840, h: 2160, e: '📺' },
  { n: 'Huge TV (8K)', d: 75, w: 7680, h: 4320, e: '📺' },
]
const ppiOf = (w: number, h: number, d: number) => Math.hypot(w, h) / d

export default function BuildScreen({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const [w, setW] = useState(16)
  const [h, setH] = useState(9)
  const [diag, setDiag] = useState(6.1)
  const total = w * h
  const ppi = ppiOf(w, h, diag)
  const physW = diag * w / Math.hypot(w, h), physH = diag * h / Math.hypot(w, h)
  const pxMm = 25.4 / ppi

  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="bench">
        <div className="stack">
          <div className="card" style={{ padding: 12 }}>
            <Grid w={w} h={h} />
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <h3>Your screen</h3>
            <Slider label={<span style={{ color: 'var(--r)' }}>Pixels across (columns)</span>} value={HS.from(w)} min={0} max={1000} onChange={v => setW(clamp(HS.to(v), 1, 7680))} display={fmt(w)} color="#ff4d5e" aria="Pixels across" />
            <div className="row" style={{ marginTop: -6, marginBottom: 6 }}>
              <button className="chip" onClick={() => setW(x => Math.max(1, x - 1))} aria-label="One fewer column">−1</button>
              <button className="chip" onClick={() => setW(x => Math.min(7680, x + 1))} aria-label="One more column">+1</button>
            </div>
            <Slider label={<span style={{ color: '#7fb0ff' }}>Pixels down (rows)</span>} value={VS.from(h)} min={0} max={1000} onChange={v => setH(clamp(VS.to(v), 1, 4320))} display={fmt(h)} color="#4a8bff" aria="Pixels down" />
            <div className="row" style={{ marginTop: -6, marginBottom: 6 }}>
              <button className="chip" onClick={() => setH(x => Math.max(1, x - 1))} aria-label="One fewer row">−1</button>
              <button className="chip" onClick={() => setH(x => Math.min(4320, x + 1))} aria-label="One more row">+1</button>
            </div>
            <div className="stat-grid">
              <div className="stat"><div className="lbl">Total pixels</div><div className="val">{fmt(total)}</div><div className="small muted">{fmt(w)} × {fmt(h)}</div></div>
              <div className="stat"><div className="lbl">Subpixels (× 3)</div><div className="val">{fmt(total * 3)}</div><div className="small muted">{words(total * 3)} tiny lights</div></div>
            </div>
            <div className="seg" style={{ marginTop: 12 }}>
              <button className="chip" onClick={() => { setW(16); setH(9) }}>Tiny 16 × 9</button>
              {STANDARDS.map(s => <button key={s.n} className={`chip ${w === s.w && h === s.h ? 'on' : ''}`} onClick={() => { setW(s.w); setH(s.h) }}><span className="sw" style={{ background: s.c }} />{s.n}</button>)}
            </div>
          </div>
        </div>
      </div>

      <div className="bench even" style={{ marginTop: 18 }}>
        <div className="card explain">
          <h4>What does 1920 × 1080 mean?</h4>
          <p>It's a recipe for a screen! <b style={{ color: 'var(--r)' }}>1,920</b> pixels in every row, going <b>across</b>, and <b style={{ color: '#7fb0ff' }}>1,080</b> rows, going <b>down</b>.</p>
          <p>Multiply them: 1,920 × 1,080 = <b>2,073,600 pixels</b>. Each pixel has 3 subpixels, so that's <b>6,220,800</b> tiny lights — all switching colors many times every second!</p>
          <button className="btn primary" onClick={() => { setW(1920); setH(1080) }} style={{ justifySelf: 'start' }}>Build 1920 × 1080</button>
        </div>
        <div className="card explain">
          <h4>HD, Full HD, 4K and 8K</h4>
          <Standards />
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th className="num">Size</th><th className="num">Pixels</th><th className="num">vs Full HD</th></tr></thead>
              <tbody>
                {STANDARDS.map(s => (
                  <tr key={s.n}><td><b style={{ color: s.c }}>■</b> {s.n}</td><td className="num">{fmt(s.w)} × {fmt(s.h)}</td><td className="num">{fmt(s.w * s.h)}</td><td className="num">{(s.w * s.h / (1920 * 1080)).toFixed(s.n === 'HD' ? 2 : 0)}×</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">4K has 4 times as many pixels as Full HD, and 8K has 16 times as many!</p>
        </div>
      </div>

      <div className="bench even" style={{ marginTop: 18 }}>
        <div className="card explain">
          <h4>Pixel density and PPI</h4>
          <p><b>PPI</b> means <i>pixels per inch</i>: how many pixels fit side by side in one inch (about the width of your thumb). More PPI = smaller pixels packed closer together = a smoother picture.</p>
          <Slider label="Screen size (corner to corner)" value={diag} min={3} max={85} step={0.1} onChange={setDiag} display={`${diag.toFixed(1)}″`} color="#ffd447" />
          <div className="stat-grid">
            <div className="stat"><div className="lbl">PPI</div><div className="val">{ppi < 10 ? ppi.toFixed(1) : fmt(ppi)}</div></div>
            <div className="stat"><div className="lbl">One pixel is</div><div className="val">{pxMm < 1 ? pxMm.toFixed(3) : pxMm.toFixed(1)} mm</div></div>
            <div className="stat"><div className="lbl">Screen width × height</div><div className="val" style={{ fontSize: 20 }}>{physW.toFixed(1)}″ × {physH.toFixed(1)}″</div></div>
          </div>
          <p className="small muted">For your {fmt(w)} × {fmt(h)} screen. PPI = (pixels along the diagonal) ÷ (diagonal in inches) = √({fmt(w)}² + {fmt(h)}²) ÷ {diag.toFixed(1)}.</p>
          <Note>{pxMm < 0.08 ? <>A pixel this small is thinner than a <b>human hair</b> (about 0.07 mm)!</> : pxMm < 0.3 ? <>Your eyes can't see pixels this small from normal distance.</> : <>These pixels are big — you could see them if you stand close!</>}</Note>
        </div>
        <div className="card explain">
          <h4>Phones, tablets, monitors and TVs</h4>
          <div className="scroll">
            <table>
              <thead><tr><th>Device</th><th className="num">Size</th><th className="num">Pixels</th><th className="num">PPI</th></tr></thead>
              <tbody>
                {DEVICES.map(d => (
                  <tr key={d.n} style={{ cursor: 'pointer' }} onClick={() => { setW(d.w); setH(d.h); setDiag(d.d) }}>
                    <td>{d.e} {d.n}</td><td className="num">{d.d}″</td><td className="num">{fmt(d.w)} × {fmt(d.h)}</td><td className="num"><b>{fmt(ppiOf(d.w, d.h, d.d))}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted">Tap a row to load it. These are typical examples; real models vary.</p>
          <p>Why can a big TV have <b>fewer</b> pixels per inch than a phone and still look great? Because you sit far away! From across the room, big pixels look just as tiny as phone pixels held near your face.</p>
        </div>
      </div>
    </>
  )
}

function Standards() {
  // nested rectangles drawn to scale
  const W = 400, H = 225
  return (
    <svg viewBox={`0 0 ${W} ${H + 4}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="HD, Full HD, 4K and 8K screens drawn to scale">
      {[...STANDARDS].reverse().map(s => {
        const sw = s.w / 7680 * W, sh = s.h / 4320 * H
        return <rect key={s.n} x={2} y={H + 2 - sh} width={sw} height={sh} fill={s.c} fillOpacity={0.22} stroke={s.c} strokeWidth={2} rx={4} />
      })}
      {STANDARDS.map(s => {
        const sw = s.w / 7680 * W, sh = s.h / 4320 * H
        return <text key={s.n} x={sw - 6} y={H + 2 - sh + (s.n === 'HD' ? 16 : 20)} textAnchor="end" fill="#fff" fontFamily="Nunito, system-ui, sans-serif" fontWeight={800} fontSize={s.n === 'HD' ? 11 : 15}>{s.n === 'Full HD' ? '' : s.n}</text>
      })}
      <text x={1920 / 7680 * W + 6} y={H + 2 - 1080 / 4320 * H + 14} fill="#3ee07a" fontFamily="Nunito, system-ui, sans-serif" fontWeight={800} fontSize={13}>Full HD</text>
    </svg>
  )
}

function Grid({ w, h }: { w: number; h: number }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const [hl, setHl] = useState<{ c: number; r: number } | null>({ c: 3, r: 2 })
  // draw at most 64 × 36 squares; if there are more pixels, each square stands for a block of them
  const gx = Math.min(w, 64), gy = Math.min(h, 36)
  const bx = w / gx, by = h / gy
  const aspect = clamp(w / h, 0.5, 2.6)
  const sel = hl && { c: Math.min(hl.c, gx - 1), r: Math.min(hl.r, gy - 1) }

  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr)
    if (!ctx) return
    ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, s.w, s.h)
    const pad = 28
    const cw = (s.w - pad - 8) / gx, chh = (s.h - pad - 8) / gy
    const gap = Math.min(cw, chh) > 10 ? 2 : Math.min(cw, chh) > 4 ? 1 : 0
    for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) {
      const inR = sel && sel.r === y, inC = sel && sel.c === x
      ctx.fillStyle = inR && inC ? '#ffd447' : inR ? '#ff4d5ecc' : inC ? '#4a8bffcc' : ((x + y) % 2 ? '#2a3866' : '#33447a')
      ctx.fillRect(pad + x * cw + gap / 2, pad + y * chh + gap / 2, cw - gap, chh - gap)
    }
    ctx.fillStyle = '#aab6da'; ctx.font = '800 12px Nunito, sans-serif'; ctx.textAlign = 'center'
    const stepX = Math.ceil(gx / Math.max(1, Math.floor((s.w - pad) / 34)))
    for (let x = 0; x < gx; x += stepX) ctx.fillText(String(Math.round(x * bx) + 1), pad + (x + 0.5) * cw, 18)
    ctx.textAlign = 'right'
    const stepY = Math.ceil(gy / Math.max(1, Math.floor((s.h - pad) / 18)))
    for (let y = 0; y < gy; y += stepY) ctx.fillText(String(Math.round(y * by) + 1), pad - 5, pad + (y + 0.5) * chh + 4)
  }, [s, gx, gy, bx, by, sel?.c, sel?.r])

  const pick = (e: React.PointerEvent) => {
    const rc = (e.currentTarget as HTMLElement).getBoundingClientRect()
    const pad = 28
    const cw = (rc.width - pad - 8) / gx, chh = (rc.height - pad - 8) / gy
    const c = Math.floor((e.clientX - rc.left - pad) / cw), r = Math.floor((e.clientY - rc.top - pad) / chh)
    if (c >= 0 && r >= 0 && c < gx && r < gy) setHl({ c, r })
  }
  const col = sel ? Math.min(w, Math.floor(sel.c * bx) + 1) : 0, row = sel ? Math.min(h, Math.floor(sel.r * by) + 1) : 0
  return (
    <>
      <div ref={ref} className="fig" style={{ aspectRatio: `${aspect} / 1`, maxHeight: '60vh', cursor: 'pointer' }}
        onPointerDown={e => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); pick(e) }}
        onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') pick(e) }}
        role="img" aria-label={`A screen grid ${w} pixels across and ${h} pixels down`}>
        <canvas ref={cv} />
      </div>
      <p className="small" style={{ margin: '10px 4px 0' }}>
        {sel && <>Pixel at <b style={{ color: 'var(--r)' }}>row {fmt(row)}</b>, <b style={{ color: '#7fb0ff' }}>column {fmt(col)}</b> is pixel number <b>{fmt((row - 1) * w + col)}</b> (counting row by row). </>}
        {(bx > 1 || by > 1) && <span className="muted">Too many to draw! Each square here stands for about {fmt(bx)} × {fmt(by)} = {fmt(bx * by)} real pixels.</span>}
        {bx <= 1 && by <= 1 && <span className="muted">Tap or slide over the grid to highlight a row and a column.</span>}
      </p>
    </>
  )
}
