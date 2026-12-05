import { useEffect, useRef, useState } from 'react'

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const rgb = (r: number, g: number, b: number) => `rgb(${r},${g},${b})`
export const hex2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase()
export const toHex = (r: number, g: number, b: number) => `#${hex2(r)}${hex2(g)}${hex2(b)}`
export function fromHex(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
/** Black or white text, whichever reads better on this colour. */
export const textOn = (r: number, g: number, b: number) => (0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#111a33' : '#ffffff')

/** Friendly big-number words for kids: 2,073,600 → "about 2.1 million" */
export function words(n: number) {
  if (n >= 1e9) return `about ${(n / 1e9).toFixed(1)} billion`
  if (n >= 1e6) return `about ${(n / 1e6).toFixed(1)} million`
  if (n >= 1e4) return `about ${Math.round(n / 1e3)} thousand`
  return fmt(n)
}

/** Track an element's CSS size and device pixel ratio. */
export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [size, setSize] = useState({ w: 0, h: 0, dpr: 1 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      setSize({ w: Math.round(r.width), h: Math.round(r.height), dpr: Math.min(window.devicePixelRatio || 1, 3) })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}

/** Size a canvas's backing store to its CSS size × DPR and return a ready 2D context in CSS units. */
export function prep(cv: HTMLCanvasElement | null, w: number, h: number, dpr: number) {
  if (!cv || !w || !h) return null
  const W = Math.round(w * dpr), H = Math.round(h * dpr)
  if (cv.width !== W) cv.width = W
  if (cv.height !== H) cv.height = H
  const ctx = cv.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return c
}

/**
 * Real downsampling: shrink a big image to w×h by halving step by step
 * (each halving averages 2×2 blocks), then a final high-quality resize.
 */
export function downsample(src: HTMLCanvasElement, w: number, h: number): HTMLCanvasElement {
  let cur: HTMLCanvasElement = src
  while (cur.width / 2 >= w && cur.height / 2 >= h) {
    const nw = Math.max(w, Math.floor(cur.width / 2)), nh = Math.max(h, Math.floor(cur.height / 2))
    const c = makeCanvas(nw, nh)
    const x = c.getContext('2d')!
    x.imageSmoothingEnabled = true
    x.imageSmoothingQuality = 'high'
    x.drawImage(cur, 0, 0, nw, nh)
    cur = c
  }
  const out = makeCanvas(w, h)
  const x = out.getContext('2d')!
  x.imageSmoothingEnabled = true
  x.imageSmoothingQuality = 'high'
  x.drawImage(cur, 0, 0, w, h)
  return out
}

/**
 * Draw one pixel as a simplified RGB subpixel trio (vertical stripes).
 * Real screens use many layouts; this is a teaching simulation.
 */
export function drawSubpixels(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, r: number, g: number, b: number, glow = true) {
  ctx.fillStyle = '#000'
  ctx.fillRect(x, y, s, s)
  const gap = Math.max(0.5, s * 0.06)
  const sw = (s - gap * 4) / 3
  const vals = [r, g, b]
  const cols = ['255,40,40', '40,255,70', '50,110,255']
  for (let i = 0; i < 3; i++) {
    const a = vals[i] / 255
    const sx = x + gap + i * (sw + gap)
    ctx.fillStyle = `rgba(${cols[i]},${0.06 + a * 0.94})`
    if (s > 30) {
      const rad = Math.min(sw / 2.5, s * 0.08)
      ctx.beginPath()
      ctx.roundRect(sx, y + gap, sw, s - gap * 2, rad)
      ctx.fill()
      if (glow && a > 0.05) {
        ctx.fillStyle = `rgba(255,255,255,${a * 0.18})`
        ctx.beginPath()
        ctx.roundRect(sx + sw * 0.2, y + gap + s * 0.06, sw * 0.25, s - gap * 2 - s * 0.12, rad)
        ctx.fill()
      }
    } else {
      ctx.fillRect(sx, y + gap, sw, s - gap * 2)
    }
  }
}
