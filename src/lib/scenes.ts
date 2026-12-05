// Procedural sample pictures, drawn with vector shapes so they can be rendered
// sharply at any size (from a tiny thumbnail to 3840 × 2160). Design space is 1600 × 900.

export type SceneKind = 'landscape' | 'football' | 'rocket' | 'character'
export const SCENES: { id: SceneKind; name: string }[] = [
  { id: 'landscape', name: 'Landscape' },
  { id: 'football', name: 'Football' },
  { id: 'rocket', name: 'Rocket' },
  { id: 'character', name: 'Blip the Pixel Pal' },
]

function rng(seed: number) {
  let s = seed >>> 0
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}
type C = CanvasRenderingContext2D
const circle = (c: C, x: number, y: number, r: number, fill: string) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill() }
function poly(c: C, pts: number[], fill: string) {
  c.fillStyle = fill; c.beginPath(); c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.closePath(); c.fill()
}

export function drawScene(ctx: C, kind: SceneKind, w: number, h: number) {
  ctx.save()
  ctx.scale(w / 1600, h / 900)
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (kind === 'landscape') landscape(ctx)
  else if (kind === 'football') football(ctx)
  else if (kind === 'rocket') rocket(ctx)
  else character(ctx)
  ctx.restore()
}

export function renderScene(kind: SceneKind, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const x = c.getContext('2d')!
  drawScene(x, kind, w, h)
  return c
}

function cloud(c: C, x: number, y: number, s: number) {
  c.fillStyle = 'rgba(255,255,255,0.95)'
  for (const [dx, dy, r] of [[0, 0, 38], [40, -18, 48], [88, 0, 40], [48, 14, 40], [-30, 10, 28], [120, 12, 28]]) {
    c.beginPath(); c.arc(x + dx * s, y + dy * s, r * s, 0, Math.PI * 2); c.fill()
  }
  c.fillStyle = 'rgba(180,200,235,0.45)'
  c.beginPath(); c.ellipse(x + 45 * s, y + 34 * s, 80 * s, 10 * s, 0, 0, Math.PI * 2); c.fill()
}

function pine(c: C, x: number, y: number, s: number, dark: string, light: string) {
  c.fillStyle = '#5a3a22'; c.fillRect(x - 6 * s, y - 10 * s, 12 * s, 30 * s)
  for (let i = 0; i < 4; i++) {
    const ty = y - 20 * s - i * 34 * s, wd = (70 - i * 13) * s
    poly(c, [x, ty - 60 * s, x - wd, ty + 10 * s, x + wd, ty + 10 * s], dark)
    poly(c, [x, ty - 60 * s, x - wd * 0.15, ty + 10 * s, x + wd, ty + 10 * s], light)
  }
}

function landscape(c: C) {
  const r = rng(7)
  // sky
  let g = c.createLinearGradient(0, 0, 0, 520)
  g.addColorStop(0, '#2d6fd6'); g.addColorStop(0.55, '#7fb8f0'); g.addColorStop(1, '#ffd9a8')
  c.fillStyle = g; c.fillRect(0, 0, 1600, 900)
  // sun
  g = c.createRadialGradient(1240, 170, 10, 1240, 170, 220)
  g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.3, 'rgba(255,220,90,0.9)'); g.addColorStop(1, 'rgba(255,200,80,0)')
  c.fillStyle = g; c.fillRect(1000, 0, 500, 420)
  circle(c, 1240, 170, 62, '#fff3a6')
  // clouds
  cloud(c, 180, 130, 1.1); cloud(c, 620, 80, 0.8); cloud(c, 960, 220, 0.6); cloud(c, 1420, 300, 0.7)
  // birds
  c.strokeStyle = '#26324f'; c.lineWidth = 3
  for (const [bx, by, bs] of [[760, 170, 1], [800, 190, 0.8], [835, 160, 0.7], [470, 250, 0.6]]) {
    c.beginPath(); c.moveTo(bx - 14 * bs, by - 6 * bs); c.quadraticCurveTo(bx - 6 * bs, by - 10 * bs, bx, by); c.quadraticCurveTo(bx + 6 * bs, by - 10 * bs, bx + 14 * bs, by - 6 * bs); c.stroke()
  }
  // hot-air balloon
  const bx = 430, by = 200
  const stripes = ['#ff4d5e', '#ffd447', '#3ee07a', '#4a8bff', '#a77bff', '#ff9a3d']
  c.save(); c.beginPath(); c.ellipse(bx, by, 46, 56, 0, 0, Math.PI * 2); c.clip()
  stripes.forEach((col, i) => { c.fillStyle = col; c.fillRect(bx - 46 + i * 15.4, by - 60, 15.4, 120) })
  c.restore()
  c.strokeStyle = '#5a3a22'; c.lineWidth = 1.5
  c.beginPath(); c.moveTo(bx - 30, by + 42); c.lineTo(bx - 9, by + 78); c.moveTo(bx + 30, by + 42); c.lineTo(bx + 9, by + 78); c.stroke()
  c.fillStyle = '#8a5a2b'; c.fillRect(bx - 10, by + 76, 20, 14)
  // mountains
  poly(c, [0, 520, 180, 300, 330, 420, 520, 240, 720, 440, 900, 300, 1100, 470, 1300, 280, 1500, 420, 1600, 360, 1600, 560, 0, 560], '#6d7fb5')
  poly(c, [520, 240, 470, 290, 500, 285, 520, 300, 545, 282, 575, 292], '#ffffff')
  poly(c, [1300, 280, 1255, 320, 1290, 315, 1310, 330, 1330, 312, 1350, 320], '#ffffff')
  poly(c, [180, 300, 150, 340, 182, 330, 205, 340], '#ffffff')
  poly(c, [0, 560, 0, 470, 240, 420, 520, 480, 800, 410, 1100, 470, 1400, 420, 1600, 460, 1600, 560], '#4f8a6b')
  // lake
  g = c.createLinearGradient(0, 560, 0, 700)
  g.addColorStop(0, '#5aa6e6'); g.addColorStop(1, '#2a5fa8')
  c.fillStyle = g; c.fillRect(0, 556, 1600, 150)
  c.globalAlpha = 0.35; circle(c, 1240, 620, 44, '#fff3a6'); c.globalAlpha = 1
  c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 2
  for (let i = 0; i < 40; i++) { const x = r() * 1600, y = 570 + r() * 120, l = 10 + r() * 40; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y); c.stroke() }
  // sailboat
  poly(c, [700, 620, 800, 620, 785, 640, 715, 640], '#a0522d')
  poly(c, [748, 615, 748, 540, 795, 612], '#ffffff')
  poly(c, [744, 615, 744, 555, 712, 612], '#ff4d5e')
  // meadow
  g = c.createLinearGradient(0, 690, 0, 900)
  g.addColorStop(0, '#6fcf5a'); g.addColorStop(1, '#2f8f3a')
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 720); c.quadraticCurveTo(400, 670, 800, 705); c.quadraticCurveTo(1200, 740, 1600, 690); c.lineTo(1600, 900); c.lineTo(0, 900); c.fill()
  // trees
  pine(c, 90, 700, 1.15, '#1f6b3d', '#2f8f4f'); pine(c, 190, 720, 0.9, '#1f6b3d', '#2f8f4f'); pine(c, 1480, 690, 1.2, '#1f6b3d', '#2f8f4f'); pine(c, 1380, 705, 0.85, '#1f6b3d', '#2f8f4f')
  // house
  c.fillStyle = '#e8574a'; c.fillRect(980, 610, 220, 140)
  poly(c, [960, 615, 1090, 520, 1220, 615], '#7a3b2e')
  c.fillStyle = '#7a3b2e'; c.fillRect(1150, 530, 26, 60)
  c.fillStyle = 'rgba(230,230,240,0.7)'; circle(c, 1166, 505, 14, 'rgba(235,235,245,0.75)'); circle(c, 1180, 480, 18, 'rgba(235,235,245,0.6)'); circle(c, 1200, 450, 22, 'rgba(235,235,245,0.45)')
  c.fillStyle = '#5a3a22'; c.fillRect(1075, 670, 46, 80)
  circle(c, 1112, 712, 3.5, '#ffd447')
  for (const wx of [1000, 1140]) {
    c.fillStyle = '#ffe9a0'; c.fillRect(wx, 640, 44, 40)
    c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.strokeRect(wx, 640, 44, 40)
    c.beginPath(); c.moveTo(wx + 22, 640); c.lineTo(wx + 22, 680); c.moveTo(wx, 660); c.lineTo(wx + 44, 660); c.stroke()
  }
  // fence
  c.fillStyle = '#f7efe0'
  for (let x = 1220; x < 1360; x += 18) { c.fillRect(x, 715, 9, 45); poly(c, [x, 715, x + 4.5, 706, x + 9, 715], '#f7efe0') }
  c.fillRect(1218, 728, 142, 6); c.fillRect(1218, 746, 142, 6)
  // sign with tiny text
  c.fillStyle = '#8a5a2b'; c.fillRect(612, 760, 8, 70)
  c.fillStyle = '#f2d39b'; c.fillRect(560, 730, 112, 46)
  c.strokeStyle = '#8a5a2b'; c.lineWidth = 3; c.strokeRect(560, 730, 112, 46)
  c.fillStyle = '#3b2a1a'; c.font = 'bold 15px sans-serif'; c.textAlign = 'center'
  c.fillText('PIXEL LAB', 616, 750); c.font = '11px sans-serif'; c.fillText('2 km  →', 616, 767)
  // grass blades
  c.strokeStyle = '#2b7a33'; c.lineWidth = 2
  for (let i = 0; i < 260; i++) { const x = r() * 1600, y = 740 + r() * 160; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y - 8 - r() * 10); c.stroke() }
  // flowers
  const fcols = ['#ff4d5e', '#ffd447', '#f06bc4', '#ffffff', '#a77bff', '#ff9a3d']
  for (let i = 0; i < 70; i++) {
    const x = r() * 1600, y = 760 + r() * 130, s = 4 + r() * 5, col = fcols[Math.floor(r() * fcols.length)]
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; circle(c, x + Math.cos(a) * s, y + Math.sin(a) * s, s * 0.7, col) }
    circle(c, x, y, s * 0.55, '#ffcf33')
  }
  // big flower with a tiny ladybug (a hidden detail!)
  c.strokeStyle = '#2b7a33'; c.lineWidth = 4; c.beginPath(); c.moveTo(380, 880); c.lineTo(384, 800); c.stroke()
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(384 + Math.cos(a) * 18, 790 + Math.sin(a) * 18, 12, 6, a, 0, Math.PI * 2); c.fill() }
  circle(c, 384, 790, 10, '#ffcf33')
  circle(c, 389, 786, 4.2, '#e01a2b'); circle(c, 392.5, 785, 1.9, '#111'); c.fillStyle = '#111'
  circle(c, 387.5, 784.5, 0.9, '#111'); circle(c, 389.5, 788, 0.9, '#111')
  // butterfly
  const ux = 880, uy = 740
  c.fillStyle = '#ff9a3d'; c.beginPath(); c.ellipse(ux - 9, uy - 6, 9, 7, -0.5, 0, Math.PI * 2); c.ellipse(ux + 9, uy - 6, 9, 7, 0.5, 0, Math.PI * 2); c.fill()
  c.fillStyle = '#ffd447'; c.beginPath(); c.ellipse(ux - 6, uy + 5, 6, 5, 0.4, 0, Math.PI * 2); c.ellipse(ux + 6, uy + 5, 6, 5, -0.4, 0, Math.PI * 2); c.fill()
  c.fillStyle = '#222'; c.fillRect(ux - 1.5, uy - 10, 3, 20)
}

function football(c: C) {
  const r = rng(3)
  // crowd
  c.fillStyle = '#1b2240'; c.fillRect(0, 0, 1600, 330)
  const crowd = ['#ff4d5e', '#4a8bff', '#ffd447', '#ffffff', '#3ee07a', '#f06bc4', '#ff9a3d']
  for (let row = 0; row < 9; row++) for (let i = 0; i < 70; i++) {
    const x = i * 23 + (row % 2) * 11 + r() * 4, y = 30 + row * 30
    circle(c, x, y, 7, crowd[Math.floor(r() * crowd.length)])
    circle(c, x, y - 11, 5, ['#f2c9a0', '#c68a5a', '#8d5a3b', '#f7dcc0'][Math.floor(r() * 4)])
  }
  // floodlight glow
  const gl = c.createRadialGradient(200, 0, 0, 200, 0, 500); gl.addColorStop(0, 'rgba(255,255,220,0.5)'); gl.addColorStop(1, 'rgba(255,255,220,0)')
  c.fillStyle = gl; c.fillRect(0, 0, 800, 400)
  // ad boards
  c.fillStyle = '#4a8bff'; c.fillRect(0, 300, 1600, 50)
  c.fillStyle = '#ffffff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'
  for (let x = 160; x < 1600; x += 420) c.fillText('PIXEL  CUP', x, 336)
  // pitch stripes
  for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#3aa64a' : '#45b955'; c.fillRect(i * 140, 350, 140, 550) }
  c.strokeStyle = '#ffffff'; c.lineWidth = 5
  c.beginPath(); c.moveTo(0, 520); c.lineTo(1600, 520); c.stroke()
  c.beginPath(); c.ellipse(800, 700, 260, 90, 0, Math.PI, Math.PI * 2); c.stroke()
  // goal
  c.strokeStyle = '#ffffff'; c.lineWidth = 9
  c.beginPath(); c.moveTo(1180, 520); c.lineTo(1180, 360); c.lineTo(1540, 360); c.lineTo(1540, 520); c.stroke()
  c.lineWidth = 1.5; c.strokeStyle = 'rgba(255,255,255,0.6)'
  for (let x = 1190; x < 1540; x += 16) { c.beginPath(); c.moveTo(x, 362); c.lineTo(x + 10, 505); c.stroke() }
  for (let y = 372; y < 510; y += 16) { c.beginPath(); c.moveTo(1182, y); c.lineTo(1538, y); c.stroke() }
  // ball shadow
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(640, 820, 170, 30, 0, 0, Math.PI * 2); c.fill()
  // ball
  const cx = 640, cy = 620, R = 190
  c.save(); c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.clip()
  c.fillStyle = '#ffffff'; c.fillRect(cx - R, cy - R, 2 * R, 2 * R)
  const pent = (px: number, py: number, s: number, rot: number) => {
    c.beginPath()
    for (let k = 0; k < 5; k++) { const a = rot + (k / 5) * Math.PI * 2 - Math.PI / 2; const fx = px + Math.cos(a) * s, fy = py + Math.sin(a) * s; k ? c.lineTo(fx, fy) : c.moveTo(fx, fy) }
    c.closePath(); c.fillStyle = '#16182a'; c.fill()
  }
  pent(cx, cy, 52, 0)
  c.strokeStyle = '#555a70'; c.lineWidth = 5
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2
    const ox = cx + Math.cos(a) * 155, oy = cy + Math.sin(a) * 155
    pent(ox, oy, 46, a + Math.PI)
    c.beginPath(); c.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52); c.lineTo(cx + Math.cos(a) * 112, cy + Math.sin(a) * 112); c.stroke()
    const b = a + Math.PI / 5
    c.beginPath(); c.moveTo(cx + Math.cos(b) * 100, cy + Math.sin(b) * 100); c.lineTo(cx + Math.cos(b) * 200, cy + Math.sin(b) * 200); c.stroke()
  }
  const sh = c.createRadialGradient(cx - 70, cy - 80, 20, cx, cy, R)
  sh.addColorStop(0, 'rgba(255,255,255,0.35)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(10,20,60,0.45)')
  c.fillStyle = sh; c.fillRect(cx - R, cy - R, 2 * R, 2 * R)
  c.restore()
  // motion lines
  c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 6
  for (const [y, l] of [[540, 140], [600, 200], [670, 160]]) { c.beginPath(); c.moveTo(cx - R - 30, y); c.lineTo(cx - R - 30 - l, y); c.stroke() }
}

function rocket(c: C) {
  const r = rng(11)
  const g = c.createLinearGradient(0, 0, 1600, 900)
  g.addColorStop(0, '#0b0f2e'); g.addColorStop(0.6, '#1d1450'); g.addColorStop(1, '#3a1660')
  c.fillStyle = g; c.fillRect(0, 0, 1600, 900)
  // nebula
  for (const [x, y, rad, col] of [[300, 250, 300, 'rgba(240,107,196,0.18)'], [1300, 650, 360, 'rgba(95,230,245,0.14)'], [900, 150, 250, 'rgba(167,123,255,0.18)']] as const) {
    const n = c.createRadialGradient(x, y, 0, x, y, rad); n.addColorStop(0, col); n.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = n; c.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // stars
  for (let i = 0; i < 420; i++) { const s = r() * 2.2 + 0.4; circle(c, r() * 1600, r() * 900, s, `rgba(255,255,${200 + Math.floor(r() * 55)},${0.5 + r() * 0.5})`) }
  for (const [x, y] of [[200, 120], [1450, 200], [1100, 80], [90, 600]]) {
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 2
    c.beginPath(); c.moveTo(x - 12, y); c.lineTo(x + 12, y); c.moveTo(x, y - 12); c.lineTo(x, y + 12); c.stroke()
  }
  // ringed planet
  const px = 1280, py = 230
  c.strokeStyle = '#ffd9a0'; c.lineWidth = 10; c.beginPath(); c.ellipse(px, py, 170, 40, -0.3, Math.PI, Math.PI * 2); c.stroke()
  const pg = c.createRadialGradient(px - 40, py - 40, 10, px, py, 110); pg.addColorStop(0, '#ffb86b'); pg.addColorStop(1, '#c8443a')
  c.fillStyle = pg; c.beginPath(); c.arc(px, py, 110, 0, Math.PI * 2); c.fill()
  c.strokeStyle = 'rgba(120,40,40,0.35)'; c.lineWidth = 10
  for (const dy of [-50, -10, 35, 70]) { c.beginPath(); c.ellipse(px, py + dy, 100, 10, -0.3, 0, Math.PI * 2); c.stroke() }
  c.strokeStyle = '#ffe9c0'; c.lineWidth = 10; c.beginPath(); c.ellipse(px, py, 170, 40, -0.3, 0, Math.PI); c.stroke()
  // moon
  circle(c, 240, 720, 160, '#c9cbe0')
  for (const [x, y, rr] of [[200, 680, 30], [290, 760, 22], [170, 790, 16], [300, 650, 14], [240, 610, 10]]) { circle(c, x, y, rr, '#a6a9c4'); circle(c, x + 3, y + 3, rr * 0.7, '#b6b9d2') }
  // rocket (tilted)
  c.save(); c.translate(820, 470); c.rotate(0.5)
  // flame
  const fg = c.createLinearGradient(0, 150, 0, 420); fg.addColorStop(0, '#fff7b0'); fg.addColorStop(0.3, '#ffd447'); fg.addColorStop(0.7, '#ff7a2f'); fg.addColorStop(1, 'rgba(255,60,60,0)')
  c.fillStyle = fg; c.beginPath(); c.moveTo(-60, 160); c.quadraticCurveTo(-50, 300, 0, 420); c.quadraticCurveTo(50, 300, 60, 160); c.fill()
  c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(-28, 160); c.quadraticCurveTo(-20, 230, 0, 280); c.quadraticCurveTo(20, 230, 28, 160); c.fill()
  // fins
  poly(c, [-80, 60, -150, 190, -70, 160], '#ff4d5e'); poly(c, [80, 60, 150, 190, 70, 160], '#ff4d5e')
  poly(c, [-10, 110, 0, 200, 10, 110], '#c22c3b')
  // body
  const bg = c.createLinearGradient(-85, 0, 85, 0); bg.addColorStop(0, '#b8c0dc'); bg.addColorStop(0.4, '#ffffff'); bg.addColorStop(1, '#8e97b8')
  c.fillStyle = bg; c.beginPath(); c.moveTo(0, -260); c.bezierCurveTo(110, -150, 95, 60, 70, 170); c.lineTo(-70, 170); c.bezierCurveTo(-95, 60, -110, -150, 0, -260); c.fill()
  c.save(); c.beginPath(); c.moveTo(0, -260); c.bezierCurveTo(110, -150, 95, 60, 70, 170); c.lineTo(-70, 170); c.bezierCurveTo(-95, 60, -110, -150, 0, -260); c.clip()
  c.fillStyle = '#ff4d5e'; c.fillRect(-120, -270, 240, 95)
  c.fillStyle = '#4a8bff'; c.fillRect(-120, 110, 240, 16)
  c.restore()
  // window
  circle(c, 0, -60, 46, '#5a6386'); const wg = c.createRadialGradient(-12, -74, 4, 0, -60, 38); wg.addColorStop(0, '#bff4ff'); wg.addColorStop(1, '#2f6fd1'); c.fillStyle = wg; c.beginPath(); c.arc(0, -60, 36, 0, Math.PI * 2); c.fill()
  circle(c, -12, -74, 8, 'rgba(255,255,255,0.8)')
  // rivets & text
  for (let i = -3; i <= 3; i++) circle(c, i * 16, 30, 3.5, '#8e97b8')
  c.fillStyle = '#26324f'; c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.fillText('PL-1', 0, 80)
  c.restore()
  // smoke puffs
  for (let i = 0; i < 14; i++) { const t = i / 14; circle(c, 640 - t * 400 + r() * 30, 760 + t * 120 + r() * 20, 30 + t * 50, `rgba(220,220,240,${0.35 - t * 0.2})`) }
}

function character(c: C) {
  // Blip, an original friendly blob character
  const g = c.createLinearGradient(0, 0, 0, 900); g.addColorStop(0, '#5fe6f5'); g.addColorStop(1, '#a77bff')
  c.fillStyle = g; c.fillRect(0, 0, 1600, 900)
  // rainbow
  const rb = ['#ff4d5e', '#ff9a3d', '#ffd447', '#3ee07a', '#4a8bff', '#a77bff']
  c.lineWidth = 34
  rb.forEach((col, i) => { c.strokeStyle = col; c.beginPath(); c.arc(800, 980, 720 - i * 34, Math.PI, Math.PI * 2); c.stroke() })
  // polka confetti
  const r = rng(5)
  for (let i = 0; i < 80; i++) { c.save(); c.translate(r() * 1600, r() * 900); c.rotate(r() * 6); c.fillStyle = rb[Math.floor(r() * 6)]; c.fillRect(-8, -4, 16, 8); c.restore() }
  // ground
  c.fillStyle = '#2f8f3a'; c.beginPath(); c.ellipse(800, 930, 900, 160, 0, 0, Math.PI * 2); c.fill()
  // shadow
  c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(800, 815, 230, 34, 0, 0, Math.PI * 2); c.fill()
  // antenna
  c.strokeStyle = '#2e2560'; c.lineWidth = 10; c.beginPath(); c.moveTo(800, 270); c.quadraticCurveTo(780, 180, 840, 140); c.stroke()
  circle(c, 845, 135, 26, '#ffd447'); circle(c, 837, 127, 8, '#fff7c2')
  // body
  const bg = c.createRadialGradient(720, 380, 40, 800, 520, 320); bg.addColorStop(0, '#ff9ad6'); bg.addColorStop(1, '#e0479f')
  c.fillStyle = bg; c.beginPath(); c.moveTo(800, 260); c.bezierCurveTo(1060, 260, 1080, 560, 1040, 700); c.bezierCurveTo(1000, 820, 600, 820, 560, 700); c.bezierCurveTo(520, 560, 540, 260, 800, 260); c.fill()
  // belly screen with pixels
  c.fillStyle = '#26324f'; c.beginPath(); c.roundRect(700, 560, 200, 150, 22); c.fill()
  const heart = ['01100110', '11111111', '11111111', '01111110', '00111100', '00011000']
  heart.forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') { c.fillStyle = (x + y) % 2 ? '#ff4d5e' : '#ff6b7a'; c.fillRect(724 + x * 19, 576 + y * 19, 17, 17) } }))
  // eyes
  for (const ex of [715, 885]) {
    circle(c, ex, 420, 64, '#ffffff'); circle(c, ex + 10, 430, 34, '#26324f'); circle(c, ex + 20, 416, 11, '#ffffff'); circle(c, ex + 2, 444, 5, '#ffffff')
  }
  // brows & mouth & cheeks
  c.strokeStyle = '#2e2560'; c.lineWidth = 10
  c.beginPath(); c.moveTo(665, 335); c.quadraticCurveTo(715, 315, 760, 335); c.moveTo(840, 335); c.quadraticCurveTo(885, 315, 935, 335); c.stroke()
  c.fillStyle = '#7a1b4f'; c.beginPath(); c.moveTo(740, 500); c.quadraticCurveTo(800, 560, 860, 500); c.closePath(); c.fill()
  c.fillStyle = '#ff6b7a'; c.beginPath(); c.ellipse(800, 525, 26, 12, 0, 0, Math.PI * 2); c.fill()
  circle(c, 640, 500, 26, 'rgba(255,120,150,0.6)'); circle(c, 960, 500, 26, 'rgba(255,120,150,0.6)')
  // feet
  c.fillStyle = '#b8327c'; c.beginPath(); c.ellipse(700, 800, 70, 28, 0, 0, Math.PI * 2); c.ellipse(900, 800, 70, 28, 0, 0, Math.PI * 2); c.fill()
  // arm with paintbrush
  c.strokeStyle = '#e0479f'; c.lineWidth = 40; c.beginPath(); c.moveTo(1030, 560); c.quadraticCurveTo(1130, 520, 1160, 420); c.stroke()
  c.save(); c.translate(1165, 400); c.rotate(0.45)
  c.fillStyle = '#ffd447'; c.fillRect(-10, -150, 20, 150)
  c.fillStyle = '#b8c0dc'; c.fillRect(-14, -185, 28, 40)
  c.fillStyle = '#3ee07a'; c.beginPath(); c.moveTo(-14, -185); c.quadraticCurveTo(0, -250, 14, -185); c.fill()
  c.restore()
  circle(c, 1160, 420, 26, '#e0479f')
  // other arm waving
  c.strokeStyle = '#e0479f'; c.beginPath(); c.moveTo(570, 560); c.quadraticCurveTo(470, 560, 440, 470); c.stroke()
  circle(c, 438, 462, 26, '#e0479f')
  // paint splats
  for (const [x, y, col] of [[1250, 250, '#3ee07a'], [1330, 330, '#4a8bff'], [1230, 360, '#ffd447']] as const) circle(c, x, y, 26, col)
}
