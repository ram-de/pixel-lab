import { useEffect, useState } from 'react'
import type { MqttClient } from 'mqtt'

// Real LED panel support. The app works the same with no lights connected:
// every call here is a no-op unless the lights are switched on in Settings.
//
// Pixel index = y * 16 + x (logical matrix order; WLED's 2D settings map it to the real wiring).
//
// Two ways to reach the panel:
//
// "At home" (mode 'local'): one WebSocket to WLED's /ws (directly, through the dev relay at /wled,
//   or from the page WLED itself serves). Live drawing goes as DDP realtime frames: one 779-byte
//   binary message sets all 256 LEDs (first byte 2 = DDP, see wled00/ws.cpp). Realtime frames only
//   last 2.5 s, so 1.2 s after drawing stops the finished picture is stored once as a normal WLED
//   picture (JSON "i"). Nothing is resent after that, so devices never fight: last change wins.
//
// "Anywhere" (mode 'mqtt'): the app publishes to an MQTT broker over secure WebSockets and WLED
//   (subscribed to <topic>/api) applies the JSON. WLED's MQTT client cannot do realtime frames, so
//   the whole picture goes as one compressed JSON command, newest wins, about 3 times a second.
//
// WLED rule learned the hard way (the ESP32 froze twice): every JSON command, from HTTP, WebSocket
// or MQTT, waits for one shared buffer inside WLED's network task. So JSON is sent strictly one at
// a time with a pause in between, and never in bursts.

export const PANEL = 16
export const PANEL_PX = PANEL * PANEL
/**
 * Highest brightness the app will ever ask for (of 255): 40%. Kind to eyes and to the power supply.
 * (A bright full panel at 50% reset the ESP32 on its 4 A supply; WLED's own limit is now 2500 mA too.)
 */
export const MAX_BRI = 102
const MIN_GAP_MS = 66 // live updates at home: ~15 per second (small changes)
// Measured on the panel: 15 full frames/s made WLED's replies jump to 500-800 ms (frames back up
// inside the ESP32 = visible lag); 8 full frames/s stayed at ~10-30 ms. So at home the panel gets
// at most 8 pictures a second (always the newest one).
const FULL_GAP_MS = 125
const MAX_WS_TEXT = 1350 // bytes per JSON WebSocket message (WLED's limit is 1428)
const JSON_GAP_MS = { local: 400, mqtt: 300 } // pause between JSON commands
const SETTLE_MS = 1200 // at home: store the picture this long after the last change

export type LightMode = 'off' | 'local' | 'mqtt'
export interface LightSettings {
  mode: LightMode
  localUrl: string
  bri: number
  broker: string // wss://… address of the MQTT broker
  home: string // household code: topic pixellab/<home>, MQTT user name <home>
  secret: string // pairing secret = MQTT password. Stored only on this device.
}
export type LightStatus = 'off' | 'connecting' | 'ok' | 'error'

const KEY = 'pixel-lab:lights:v1' // kept apart from progress so "reset" never wipes the pairing
/** The page is being served by the panel itself (the "local mode" build uploaded to WLED). */
export const ON_PANEL = import.meta.env.VITE_TARGET === 'wled'
// Served from a computer at home (npm run dev / preview): that server forwards /wled to the panel.
const viaRelay = !ON_PANEL && (import.meta.env.DEV || /^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(location.hostname))
/** "At home" can only work when the page is not on https (browsers block https → http calls). */
export const LOCAL_POSSIBLE = ON_PANEL || location.protocol !== 'https:'
const defaults: LightSettings = {
  mode: ON_PANEL || viaRelay ? 'local' : 'off',
  localUrl: ON_PANEL ? '' : viaRelay ? '/wled' : 'http://pixellab.local',
  bri: 64,
  broker: 'wss://mqtt.sidira.ai',
  home: '',
  secret: '',
}

function loadSettings(): LightSettings {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } as LightSettings
    s.bri = Math.max(1, Math.min(MAX_BRI, Math.round(Number(s.bri) || defaults.bri))) // older saves allowed up to 128
    if (s.mode === 'local' && !LOCAL_POSSIBLE) s.mode = 'off'
    return s
  } catch { return { ...defaults } }
}

let settings = loadSettings()
let status: LightStatus = 'off'
let statusMsg = ''
const subs = new Set<() => void>()
const emit = () => subs.forEach(f => f())

function setStatus(s: LightStatus, msg = '') {
  if (s === status && msg === statusMsg) return
  status = s; statusMsg = msg; emit()
}

type Cmd = Record<string, unknown>
let openWaiters: ((ok: boolean) => void)[] = []
const topic = (leaf: string) => `pixellab/${settings.home.trim()}/${leaf}`

// ---------- "At home": a WebSocket that reconnects by itself ----------

let ws: WebSocket | null = null
let retryTimer: number | null = null
let retryDelay = 1000

function wsUrl() {
  const base = settings.localUrl.trim().replace(/\/+$/, '')
  if (/^https?:\/\//i.test(base)) return base.replace(/^http/i, 'ws') + '/ws'
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  return `${proto}://${location.host}${base}/ws` // '' = page served by the panel itself; '/wled' = local relay
}

function connectLocal() {
  let sock: WebSocket
  try { sock = new WebSocket(wsUrl()) } catch (e) { fail(e instanceof Error ? e.message : 'Bad lights address'); return }
  ws = sock
  sock.onopen = () => { retryDelay = 1000; setStatus('ok'); onReady() }
  sock.onmessage = ev => {
    if (typeof ev.data !== 'string') return
    if (ev.data.includes('"error"')) console.warn('[lights]', ev.data)
    jsonDone() // WLED answers every JSON command, so the next one may go
  }
  sock.onclose = () => { if (ws === sock) { ws = null; fail('The lights did not answer') } }
  sock.onerror = () => { /* onclose follows */ }
}

function fail(msg: string) {
  setStatus('error', msg)
  openWaiters.forEach(f => f(false)); openWaiters = []
  if (settings.mode === 'local' && retryTimer === null) {
    retryTimer = window.setTimeout(() => { retryTimer = null; connect() }, retryDelay)
    retryDelay = Math.min(retryDelay * 2, 8000)
  }
}

// ---------- "Anywhere": MQTT over secure WebSockets ----------

let mq: MqttClient | null = null
let panelOnline = false

async function connectMqtt() {
  const s = settings
  if (!s.home.trim() || !s.secret) { setStatus('error', 'Enter the household code and pairing secret'); return }
  let mod: typeof import('mqtt')
  try { mod = await import('mqtt') } catch { setStatus('error', 'Could not load the internet connection'); return }
  if (settings !== s || settings.mode !== 'mqtt') return // settings changed while loading
  panelOnline = false
  const client = mod.connect(s.broker.trim(), {
    username: s.home.trim(), password: s.secret,
    clientId: `pixellab-app-${Math.random().toString(36).slice(2, 10)}`,
    clean: true, reconnectPeriod: 4000, connectTimeout: 8000, keepalive: 30,
  })
  mq = client
  client.on('connect', () => {
    setStatus('connecting', 'Connected to the internet relay. Waiting for the lights…')
    // WLED keeps a retained "online"/"offline" message on <topic>/status.
    client.subscribe(topic('status'), { qos: 0 })
  })
  client.on('message', (t, payload) => {
    if (t !== topic('status')) return
    panelOnline = payload.toString() === 'online'
    if (panelOnline) { setStatus('ok'); onReady() } else { setStatus('error', 'The lights are offline (unplugged or not on Wi-Fi?)'); openWaiters.forEach(f => f(false)); openWaiters = [] }
  })
  client.on('error', err => {
    const m = String(err?.message ?? err)
    setStatus('error', /auth|not authorized|bad user/i.test(m) ? 'Wrong household code or pairing secret' : 'Cannot reach the internet relay')
    if (/auth|not authorized|bad user/i.test(m)) client.end(true) // don't keep retrying a wrong password
  })
  client.on('offline', () => setStatus('error', 'Cannot reach the internet relay'))
  client.on('reconnect', () => { if (status !== 'error') setStatus('connecting') })
}

// ---------- connection management ----------

function connect() {
  disconnect()
  if (settings.mode === 'off') { setStatus('off'); return }
  setStatus('connecting')
  if (settings.mode === 'local') connectLocal()
  else void connectMqtt()
}

function disconnect() {
  if (retryTimer !== null) { clearTimeout(retryTimer); retryTimer = null }
  if (ws) { const s = ws; ws = null; s.onclose = null; s.close() }
  if (mq) { const c = mq; mq = null; c.removeAllListeners(); c.end(true) }
  panelOnline = false
  jsonQueue.clear()
  if (jsonBusy !== null) { clearTimeout(jsonBusy); jsonBusy = null }
}

function ready() {
  if (status !== 'ok') return false
  if (settings.mode === 'local') return !!ws && ws.readyState === WebSocket.OPEN && ws.bufferedAmount < 4000
  if (settings.mode === 'mqtt') return !!mq && mq.connected && panelOnline
  return false
}

/** After (re)connecting: power on and set brightness. We do not resend our old picture here,
 * so a device waking up never overwrites what someone else drew in the meantime. */
function onReady() {
  openWaiters.forEach(f => f(true)); openWaiters = []
  // WLED ignores pixel data sent together with "turn on", so this goes in its own message.
  sendJson('power', { on: true, bri: settings.bri, transition: 0 })
  lastSent = null
  if (current && current !== lastSettled) showFrame(current) // a change made while we were connecting
}

// ---------- JSON commands: one at a time, newest of each kind wins ----------

const jsonQueue = new Map<string, Cmd>() // kind -> latest command of that kind
let jsonBusy: number | null = null // timer while a command is being handled
let jsonNextAt = 0

function sendJson(kind: string, cmd: Cmd) {
  jsonQueue.delete(kind) // re-insert so the newest goes to the back of the line
  jsonQueue.set(kind, cmd)
  pumpJson()
}
function jsonDone() {
  if (jsonBusy === null) return
  clearTimeout(jsonBusy); jsonBusy = null
  const gap = settings.mode === 'mqtt' ? JSON_GAP_MS.mqtt : JSON_GAP_MS.local
  jsonNextAt = performance.now() + gap
  window.setTimeout(pumpJson, gap)
}
function pumpJson() {
  if (jsonBusy !== null || !jsonQueue.size || !ready() || performance.now() < jsonNextAt) return
  const [kind, cmd] = jsonQueue.entries().next().value!
  jsonQueue.delete(kind)
  const text = JSON.stringify(cmd)
  if (settings.mode === 'mqtt') {
    mq!.publish(topic('api'), text, { qos: 0, retain: false })
    jsonBusy = window.setTimeout(jsonDone, 0) // MQTT has no reply; the gap in jsonDone paces us
    return
  }
  if (text.length > MAX_WS_TEXT) { void postJson(text); return }
  ws!.send(text)
  jsonBusy = window.setTimeout(jsonDone, 2000) // no answer: carry on anyway
}
/** Too big for one WebSocket message: a single HTTP request instead (still one at a time). */
async function postJson(text: string) {
  jsonBusy = window.setTimeout(jsonDone, 4000)
  const base = settings.localUrl.trim().replace(/\/+$/, '')
  try { await fetch(`${base}/json/state`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: text }) } catch { /* next change retries */ }
  jsonDone()
}

// ---------- frames ----------

type Frame = string[] // 256 × "RRGGBB"
let current: Frame | null = null // what the app wants on the panel
let lastSent: Frame | null = null // what we last sent
let lastSettled: Frame | null = null // what we last stored as a normal WLED picture
let timer: number | null = null
let settleTimer: number | null = null
let lastTime = 0

const hexOf = (c: string | null | undefined) => (c ? c.replace('#', '').toUpperCase().slice(0, 6) : '000000')

/** Fit any square drawing onto the 16×16 panel: big pictures are block-averaged, small ones repeated. */
export function fitToPanel(px: (string | null)[], size: number): Frame {
  if (size === PANEL) return px.map(hexOf)
  const out: Frame = []
  for (let y = 0; y < PANEL; y++) for (let x = 0; x < PANEL; x++) {
    if (size < PANEL) { out.push(hexOf(px[Math.floor(y * size / PANEL) * size + Math.floor(x * size / PANEL)])); continue }
    const k = size / PANEL
    let r = 0, g = 0, b = 0, n = 0
    for (let yy = y * k; yy < (y + 1) * k; yy++) for (let xx = x * k; xx < (x + 1) * k; xx++) {
      const v = parseInt(hexOf(px[yy * size + xx]), 16)
      r += (v >> 16) & 255; g += (v >> 8) & 255; b += v & 255; n++
    }
    out.push([r, g, b].map(c => Math.round(c / n).toString(16).padStart(2, '0')).join('').toUpperCase())
  }
  return out
}

/**
 * The whole picture as ONE WLED JSON command. Runs of the same colour become
 * [start, stop, colour] ranges, so a drawing on a black background stays small.
 */
export function pictureCommand(f: Frame): Cmd {
  const items: (number | string)[] = []
  for (let i = 0; i < f.length;) {
    let j = i + 1
    while (j < f.length && f[j] === f[i]) j++
    if (j - i > 1) items.push(i, j, f[i]); else items.push(i, f[i])
    i = j
  }
  return { seg: { id: 0, i: items } }
}

let seq = 0
let lastFullAt = 0

/** One DDP message for WLED's WebSocket: [2 = DDP] + 10-byte header + RGB for `count` LEDs from `start`. */
function ddpPacket(f: Frame, start: number, count: number, push: boolean) {
  const out = new Uint8Array(11 + count * 3)
  const off = start * 3, len = count * 3
  seq = (seq % 15) + 1
  out.set([2, push ? 0x41 : 0x40 /* DDP v1 (+ push = show now) */, seq, 0x0B /* RGB, 8 bit */, 1 /* display */,
    (off >>> 24) & 255, (off >>> 16) & 255, (off >>> 8) & 255, off & 255, len >> 8, len & 255])
  for (let i = 0; i < count; i++) {
    const v = parseInt(f[start + i], 16)
    out[11 + i * 3] = v >> 16; out[12 + i * 3] = (v >> 8) & 255; out[13 + i * 3] = v & 255
  }
  return out
}

/**
 * Send the whole picture as one DDP frame, at most every FULL_GAP_MS.
 * Returns how long to wait if it has to wait its turn (0 = sent).
 * (Partial frames were tried on the panel on 2026-12-04 and the ESP32 stopped responding, so
 * only whole frames are used: they never caused a problem at 8 per second.)
 */
function sendDdp(f: Frame): number {
  const now = performance.now()
  const wait = FULL_GAP_MS - (now - lastFullAt)
  if (wait > 0) return wait
  ws!.send(ddpPacket(f, 0, PANEL_PX, true))
  lastFullAt = now
  return 0
}

/** At home: store the finished picture as a normal (frozen) WLED picture and leave realtime mode. */
function settle() {
  settleTimer = null
  if (!current || current === lastSettled) return
  // Full picture (another device may have changed it), then leave realtime so it shows at once.
  sendJson('picture', { ...pictureCommand(current), live: false })
  lastSettled = current
}

function flush() {
  timer = null
  if (!current || current === lastSent) return
  if (!ready()) { if (status === 'ok') timer = window.setTimeout(flush, 30); return } // busy: try again shortly
  lastTime = performance.now()
  const f = current
  if (settings.mode === 'mqtt') {
    sendJson('picture', pictureCommand(f)) // newest picture wins; paced by the JSON queue
    lastSettled = f
  } else {
    const wait = sendDdp(f)
    if (wait > 0) { timer = window.setTimeout(flush, wait); return } // a full frame waits its turn
    if (settleTimer !== null) clearTimeout(settleTimer)
    settleTimer = window.setTimeout(settle, SETTLE_MS)
  }
  lastSent = f
}

/** Show a picture on the panel (throttled; only the newest picture is sent). */
export function showFrame(f: Frame) {
  if (settings.mode === 'off') return
  current = f
  if (timer !== null) return
  const wait = Math.max(0, MIN_GAP_MS - (performance.now() - lastTime))
  timer = window.setTimeout(flush, wait)
}
export function showPixels(px: (string | null)[], size: number) { showFrame(fitToPanel(px, size)) }
export function showColor(hex: string) { showFrame(Array(PANEL_PX).fill(hexOf(hex))) }
/** Send the full picture now, ignoring what we think is already on the panel. */
export function sendPicture(px: (string | null)[], size: number) { lastSent = null; lastSettled = null; showPixels(px, size) }
export function clearPanel() { showFrame(Array(PANEL_PX).fill('000000')) }

/** Calibration: a red line from the top-left corner pointing right, then the other corners. */
export function showCalibration() {
  const f: Frame = Array(PANEL_PX).fill('000000')
  for (let x = 0; x < 4; x++) f[x] = 'FF0000' // top-left, pointing right: red
  f[PANEL - 1] = '00FF00' // top-right: green
  f[PANEL_PX - PANEL] = '0000FF' // bottom-left: blue
  f[PANEL_PX - 1] = 'FFFFFF' // bottom-right: white
  lastSent = null; lastSettled = null
  showFrame(f)
}

// ---------- settings ----------

export function getLightSettings() { return settings }
export function updateLightSettings(patch: Partial<LightSettings>) {
  const before = settings
  settings = { ...settings, ...patch, bri: Math.max(1, Math.min(MAX_BRI, Math.round(patch.bri ?? settings.bri))) }
  if (settings.mode === 'local' && !LOCAL_POSSIBLE) settings.mode = 'off'
  try { localStorage.setItem(KEY, JSON.stringify(settings)) } catch { /* private mode: keep in memory */ }
  const reconnect = (['mode', 'localUrl', 'broker', 'home', 'secret'] as const).some(k => before[k] !== settings[k])
  if (settings.mode === 'off') { disconnect(); current = null; lastSent = null; lastSettled = null; setStatus('off') }
  else if (reconnect) { retryDelay = 1000; current = null; lastSent = null; lastSettled = null; connect() }
  else if (before.bri !== settings.bri) sendJson('bri', { bri: settings.bri })
  emit()
}

/** Make sure the lights are connected. Resolves true when they answer. */
export function testLights(): Promise<boolean> {
  if (settings.mode === 'off') return Promise.resolve(false)
  if (ready()) return Promise.resolve(true)
  return new Promise(res => {
    openWaiters.push(res)
    if (!ws && !mq) { retryDelay = 1000; connect() }
    setTimeout(() => { const i = openWaiters.indexOf(res); if (i >= 0) { openWaiters.splice(i, 1); res(false) } }, 8000)
  })
}

export function useLights() {
  const [, force] = useState(0)
  useEffect(() => { const f = () => force(n => n + 1); subs.add(f); return () => { subs.delete(f) } }, [])
  return { settings, status, statusMsg, connected: status === 'ok', on: settings.mode !== 'off' }
}

// A sleeping iPad tab must not keep a connection open (the ESP32 has room for very few).
document.addEventListener('visibilitychange', () => {
  if (settings.mode === 'off') return
  if (document.hidden) { disconnect(); setStatus('connecting') } else connect()
})

if (settings.mode !== 'off') connect()
