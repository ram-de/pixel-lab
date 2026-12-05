import { useEffect, useMemo, useRef, useState } from 'react'
import type { Section } from '../App'
import { Slider, TopBar } from '../components/ui'
import { resetProgress, updateProgress, useProgress } from '../lib/store'
import { drawSubpixels, prep, rgb, useSize } from '../lib/util'

type Visual = { kind: 'grid'; w: number; h: number } | { kind: 'subpixel'; c: [number, number, number] } | { kind: 'swatch'; c: [number, number, number] }
interface MC { id: string; type: 'mc'; q: string; options: string[]; answer: number; explain: string; visual?: Visual; swatches?: boolean }
interface Mix { id: string; type: 'mix'; q: string; target: [number, number, number]; name: string; explain: string }
type Q = MC | Mix

const QUESTIONS: Q[] = [
  { id: 'q1', type: 'mc', q: 'What is a pixel?', options: ['The tiniest dot of color on a screen', 'A type of battery', 'A computer mouse button', 'A very small speaker'], answer: 0, explain: 'A pixel is the smallest dot of color on a screen. Pictures are made of lots of them!' },
  { id: 'q2', type: 'mc', q: 'What do the letters RGB stand for?', options: ['Red, Green, Blue', 'Red, Gold, Brown', 'Round, Glowing, Bright', 'Rainbow, Grey, Black'], answer: 0, explain: 'RGB means Red, Green and Blue — the three colors of light a screen uses.' },
  { id: 'q3', type: 'mc', q: 'What color do red light and green light make together?', options: ['#FFFF00', '#8B4513', '#800080', '#000000'], swatches: true, answer: 0, explain: 'Red light + green light = yellow! Light adds up and gets brighter, unlike paint.' },
  { id: 'q4', type: 'mc', q: 'What color do red light and blue light make together?', options: ['#FF00FF', '#00FF00', '#FFFF00', '#FFFFFF'], swatches: true, answer: 0, explain: 'Red + blue light makes magenta, a bright pinky-purple.' },
  { id: 'q5', type: 'mc', q: 'What color do green light and blue light make together?', options: ['#00FFFF', '#FF8C00', '#FF0000', '#000000'], swatches: true, answer: 0, explain: 'Green + blue light makes cyan, a bright sky blue.' },
  { id: 'q6', type: 'mc', q: 'What do you see when red, green and blue lights are ALL at full brightness?', options: ['White', 'Black', 'Brown', 'Grey'], answer: 0, explain: 'All three lights at full power add up to white light.' },
  { id: 'q7', type: 'mc', q: 'What do you see when red, green and blue are ALL switched off (0)?', options: ['Black', 'White', 'Yellow', 'Rainbow'], answer: 0, explain: 'No light at all looks black.' },
  { id: 'q8', type: 'mc', q: 'What is the brightest number a subpixel can have?', options: ['255', '100', '10', '1,000'], answer: 0, explain: 'Brightness goes from 0 (off) up to 255 (full brightness).' },
  { id: 'q9', type: 'mc', q: 'How many brightness steps does each light have, from 0 to 255?', options: ['256', '255', '100', '3'], answer: 0, explain: 'Counting 0 as a step too, 0 to 255 is 256 steps.' },
  { id: 'q10', type: 'mc', q: 'About how many colors can RGB make?', options: ['16,777,216', '3', '256', '1,000'], answer: 0, explain: '256 × 256 × 256 = 16,777,216 colors — almost 17 million!' },
  { id: 'q11', type: 'mc', q: 'In our simple model, how many subpixels are in one pixel?', options: ['3', '1', '10', '256'], answer: 0, explain: 'One red, one green and one blue: 3 subpixels.' },
  { id: 'q12', type: 'mc', q: 'How many pixels are in this picture?', visual: { kind: 'grid', w: 4, h: 3 }, options: ['12', '7', '4', '3'], answer: 0, explain: '4 pixels across × 3 rows = 12 pixels.' },
  { id: 'q13', type: 'mc', q: 'How many pixels are in this picture?', visual: { kind: 'grid', w: 5, h: 5 }, options: ['25', '10', '20', '5'], answer: 0, explain: '5 across × 5 down = 25 pixels.' },
  { id: 'q14', type: 'mc', q: 'In a 1920 × 1080 screen, what does 1920 tell you?', options: ['How many pixels go across each row', 'The year it was made', 'How many colors it has', 'How heavy it is'], answer: 0, explain: '1920 is the width: 1,920 pixels in each row going across. 1080 is how many rows go down.' },
  { id: 'q15', type: 'mc', q: 'Which has more pixels?', options: ['4K', 'HD', 'They are the same', 'Neither has pixels'], answer: 0, explain: '4K is 3840 × 2160 — way more pixels than HD (1280 × 720).' },
  { id: 'q16', type: 'mc', q: '4K has how many times as many pixels as Full HD?', options: ['4 times', '2 times', '10 times', 'The same'], answer: 0, explain: '4K is twice as wide AND twice as tall as Full HD, so 2 × 2 = 4 times the pixels.' },
  { id: 'q17', type: 'mc', q: 'What does PPI stand for?', options: ['Pixels per inch', 'Pictures per item', 'Power per image', 'Paint per ink'], answer: 0, explain: 'PPI means pixels per inch: how many pixels fit in one inch.' },
  { id: 'q18', type: 'mc', q: 'A phone and a giant TV both have 4K. Which has the higher PPI?', options: ['The phone', 'The TV', 'They are the same', 'You can never tell'], answer: 0, explain: 'Same number of pixels squeezed into a much smaller phone screen = more pixels per inch.' },
  { id: 'q19', type: 'mc', q: 'When you mix lots of PAINT colors together, the mix gets…', options: ['Darker', 'Brighter', 'Invisible', 'Glowing'], answer: 0, explain: 'Paint soaks up light, so more paint colors = darker. Light is the opposite: more = brighter.' },
  { id: 'q20', type: 'mc', q: 'What does FPS stand for?', options: ['Frames per second', 'Fast pixel speed', 'Football players scored', 'Flashes per screen'], answer: 0, explain: 'FPS is frames per second: how many pictures are shown each second.' },
  { id: 'q21', type: 'mc', q: 'A screen redraws itself 60 times every second. What is its refresh rate?', options: ['60 Hz', '60 FPS of paint', '60 PPI', '60 pixels'], answer: 0, explain: 'Refresh rate is measured in hertz (Hz). 60 times a second = 60 Hz.' },
  { id: 'q22', type: 'mc', q: 'A game makes 120 frames each second, but the screen is 60 Hz. How many new pictures can you see each second?', options: ['60', '120', '180', '0'], answer: 0, explain: 'The screen can only redraw 60 times a second, so you see at most 60 new pictures.' },
  { id: 'q23', type: 'mc', q: 'Why does a very low-resolution picture look blocky?', options: ['Each pixel is big and can only be one color', 'The screen is dirty', 'The colors are too bright', 'It has too many pixels'], answer: 0, explain: 'With few pixels, each one covers a big piece of the picture with just one color — so you see squares.' },
  { id: 'q24', type: 'mc', q: 'What happens to a tiny ladybug in a picture with only 8 × 8 pixels?', options: ['It disappears into the colors around it', 'It gets bigger', 'It turns into a butterfly', 'It becomes extra sharp'], answer: 0, explain: 'The ladybug is smaller than one pixel, so its color gets mixed (averaged) with the grass and flowers.' },
  { id: 'q25', type: 'mc', q: 'Which screen has pixels that make their OWN light?', options: ['OLED', 'LCD', 'A paper book', 'A chalkboard'], answer: 0, explain: 'OLED pixels glow by themselves. LCDs need a backlight shining behind them.' },
  { id: 'q26', type: 'mc', q: 'Why does black look extra black on an OLED screen?', options: ['Its pixels can switch completely off', 'It has black paint inside', 'It uses a black backlight', 'It is always turned off'], answer: 0, explain: 'An OLED pixel showing black just turns off, so no light comes out at all.' },
  { id: 'q27', type: 'mc', q: 'How do moving pictures (animations) work?', options: ['Showing many still pictures very quickly', 'The pixels slide around the screen', 'Tiny robots move the picture', 'The screen shakes'], answer: 0, explain: 'The screen shows still frames one after another, changing some pixel colors each time. Your brain sees motion.' },
  { id: 'q28', type: 'mc', q: 'From far away, what color does this pixel look?', visual: { kind: 'subpixel', c: [255, 255, 0] }, options: ['#FFFF00', '#00FFFF', '#FF00FF', '#FFFFFF'], swatches: true, answer: 0, explain: 'Red and green on, blue off = yellow.' },
  { id: 'q29', type: 'mc', q: 'From far away, what color does this pixel look?', visual: { kind: 'subpixel', c: [255, 0, 255] }, options: ['#FF00FF', '#00FF00', '#FFFF00', '#000000'], swatches: true, answer: 0, explain: 'Red and blue on, green off = magenta.' },
  { id: 'q30', type: 'mc', q: 'Red 128, Green 128, Blue 128 makes which color?', options: ['Grey', 'Green', 'Purple', 'Orange'], answer: 0, explain: 'When all three lights have the same medium brightness, you get grey.' },
  { id: 'q31', type: 'mc', q: 'What happens with MORE color depth (more bits per color)?', options: ['Colors look smoother with no stripes', 'The screen gets heavier', 'There are fewer colors', 'Pixels get bigger'], answer: 0, explain: 'More bits means more brightness steps, so color changes look smooth.' },
  { id: 'q32', type: 'mc', q: 'Which resolution is 8K?', options: ['7680 × 4320', '1280 × 720', '1920 × 1080', '800 × 600'], answer: 0, explain: '8K is 7680 × 4320 — about 33 million pixels!' },
  { id: 'q33', type: 'mc', q: 'A tiny screen is 2 × 2 pixels. How many subpixels does it have?', visual: { kind: 'grid', w: 2, h: 2 }, options: ['12', '4', '6', '8'], answer: 0, explain: '2 × 2 = 4 pixels, and each has 3 subpixels: 4 × 3 = 12.' },
  { id: 'q34', type: 'mc', q: 'Which of these would show finer details?', options: ['3840 × 2160 pixels', '320 × 180 pixels', '64 × 36 pixels', '8 × 8 pixels'], answer: 0, explain: 'More pixels means each one covers a smaller part of the scene, so small details can show.' },
  { id: 'm1', type: 'mix', q: 'Color mixing challenge: make ORANGE!', target: [255, 140, 0], name: 'orange', explain: 'Orange = lots of red, about half green, no blue (like R 255, G 140, B 0).' },
  { id: 'm2', type: 'mix', q: 'Color mixing challenge: make CYAN!', target: [0, 255, 255], name: 'cyan', explain: 'Cyan = green + blue at full, with red off.' },
  { id: 'm3', type: 'mix', q: 'Color mixing challenge: make PURPLE!', target: [140, 0, 255], name: 'purple', explain: 'Purple = lots of blue, some red, no green.' },
  { id: 'm4', type: 'mix', q: 'Color mixing challenge: make YELLOW!', target: [255, 255, 0], name: 'yellow', explain: 'Yellow = red + green at full, blue off.' },
  { id: 'm5', type: 'mix', q: 'Color mixing challenge: make PINK!', target: [255, 105, 180], name: 'pink', explain: 'Pink = full red, a little green, and quite a lot of blue.' },
]
const ROUND = 10
const shuffle = <T,>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
function makeRound(): Q[] {
  const mc = shuffle(QUESTIONS.filter(q => q.type === 'mc')).slice(0, ROUND - 2)
  const mix = shuffle(QUESTIONS.filter(q => q.type === 'mix')).slice(0, 2)
  return shuffle([...mc, ...mix]).map(q => {
    if (q.type !== 'mc') return q
    const order = shuffle(q.options.map((_, i) => i))
    return { ...q, options: order.map(i => q.options[i]), answer: order.indexOf(q.answer) }
  })
}
const medalFor = (s: number) => (s >= 10 ? 'gold' : s >= 8 ? 'silver' : s >= 6 ? 'bronze' : null)
const MEDAL = { gold: { e: '🥇', n: 'Gold', c: '#ffd447' }, silver: { e: '🥈', n: 'Silver', c: '#d6dcef' }, bronze: { e: '🥉', n: 'Bronze', c: '#e09a5a' } }

export default function Quiz({ sec, onBack }: { sec: Section; onBack: () => void }) {
  const p = useProgress()
  const [round, setRound] = useState<Q[] | null>(null)
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [answered, setAnswered] = useState<null | { ok: boolean; pick?: number }>(null)
  const [mix, setMix] = useState<[number, number, number]>([0, 0, 0])
  const [confirmReset, setConfirmReset] = useState(false)
  const done = round && i >= round.length

  const start = () => { setRound(makeRound()); setI(0); setScore(0); setAnswered(null); setMix([0, 0, 0]) }
  const record = (q: Q, ok: boolean) => {
    setAnswered(a => a ?? { ok })
    if (ok) { setScore(s => s + 1); updateProgress(pr => ({ ...pr, mastered: { ...pr.mastered, [q.id]: true } })) }
  }
  const next = () => {
    setAnswered(null); setMix([0, 0, 0])
    const ni = i + 1
    setI(ni)
    if (round && ni >= round.length) {
      const m = medalFor(score)
      updateProgress(pr => ({ ...pr, rounds: pr.rounds + 1, bestScore: Math.max(pr.bestScore, score), medals: m ? { ...pr.medals, [m]: pr.medals[m] + 1 } : pr.medals }))
    }
  }

  const mastered = Object.keys(p.mastered).length
  const header = (
    <div className="card" style={{ marginBottom: 18 }}>
      <div className="row">
        <span className="medal" style={{ fontSize: 20 }}>🥇 {p.medals.gold}</span>
        <span className="medal" style={{ fontSize: 20 }}>🥈 {p.medals.silver}</span>
        <span className="medal" style={{ fontSize: 20 }}>🥉 {p.medals.bronze}</span>
        <span className="grow" />
        <span className="small muted">Best score {p.bestScore}/{ROUND} · {p.rounds} rounds played</span>
      </div>
      <div style={{ marginTop: 10 }}>
        <div className="small" style={{ marginBottom: 4 }}><b>{mastered}</b> of {QUESTIONS.length} questions mastered</div>
        <div className="bar"><i style={{ width: `${mastered / QUESTIONS.length * 100}%` }} /></div>
      </div>
    </div>
  )

  if (!round) return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      {header}
      <div className="card explain" style={{ textAlign: 'center', padding: 28 }}>
        <div style={{ fontSize: 56 }} aria-hidden>🏆</div>
        <h2>Ready for a science challenge?</h2>
        <p className="muted">{ROUND} questions, including 2 color-mixing experiments. Score 6 for <b style={{ color: MEDAL.bronze.c }}>bronze</b>, 8 for <b style={{ color: MEDAL.silver.c }}>silver</b>, and all 10 for <b style={{ color: MEDAL.gold.c }}>gold</b>!</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn primary" style={{ minHeight: 60, fontSize: 20, padding: '0 32px' }} onClick={start}>Start quiz</button>
        </div>
        <div style={{ marginTop: 16 }}>
          {!confirmReset ? <button className="btn" onClick={() => setConfirmReset(true)}>Reset my progress</button> : (
            <div className="row" style={{ justifyContent: 'center' }}>
              <span>Erase medals, quiz progress and saved art?</span>
              <button className="btn" style={{ background: 'var(--r)', color: '#fff' }} onClick={() => { resetProgress(); setConfirmReset(false) }}>Yes, erase</button>
              <button className="btn" onClick={() => setConfirmReset(false)}>Keep it</button>
            </div>
          )}
        </div>
      </div>
    </>
  )

  if (done) {
    const m = medalFor(score)
    return (
      <>
        <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
        {header}
        <div className="card explain" style={{ textAlign: 'center', padding: 28, position: 'relative', overflow: 'hidden' }}>
          {m && <Confetti />}
          <div style={{ fontSize: 80, animation: 'pop .5s ease' }} aria-hidden>{m ? MEDAL[m].e : '⭐'}</div>
          <h2>{m ? `${MEDAL[m].n} medal!` : 'Good try!'}</h2>
          <p className="big-num">{score} / {round.length}</p>
          <p className="muted">{m === 'gold' ? 'Perfect! You are a pixel scientist!' : m ? 'Great work! Play again to aim for gold.' : 'Explore the labs, then try again — you can do it!'}</p>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="btn primary" onClick={start}>Play again</button>
            <button className="btn" onClick={() => setRound(null)}>Done</button>
          </div>
        </div>
      </>
    )
  }

  const q = round[i]
  return (
    <>
      <TopBar title={sec.title} icon={sec.icon} color={sec.color} onBack={onBack} />
      <div className="card" style={{ maxWidth: 760, margin: '0 auto' }}>
        <div className="row" style={{ marginBottom: 8 }}>
          <b>Question {i + 1} of {round.length}</b><span className="grow" /><span className="muted">Score {score}</span>
        </div>
        <div className="bar" style={{ marginBottom: 18 }}><i style={{ width: `${(i / round.length) * 100}%` }} /></div>
        <h3 style={{ fontSize: 'clamp(22px,3.4vw,28px)', marginBottom: 16 }}>{q.q}</h3>
        {q.type === 'mc' ? (
          <>
            {q.visual && <VisualBox v={q.visual} />}
            <div style={{ display: 'grid', gap: 10, gridTemplateColumns: q.swatches ? 'repeat(2, minmax(0,1fr))' : '1fr' }}>
              {q.options.map((o, k) => {
                const cls = answered ? (k === q.answer ? 'right' : answered.pick === k ? 'wrong' : '') : ''
                return (
                  <button key={k} className={`opt ${cls}`} disabled={!!answered} onClick={() => { setAnswered({ ok: k === q.answer, pick: k }); record(q, k === q.answer) }}
                    aria-label={q.swatches ? `Color option ${k + 1}` : o} style={q.swatches ? { minHeight: 90, justifyContent: 'center' } : {}}>
                    {q.swatches ? <span style={{ width: '100%', height: 60, borderRadius: 10, background: o, border: '2px solid #ffffff30' }} /> : o}
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <MixChallenge q={q} mix={mix} setMix={setMix} locked={!!answered} onCheck={ok => record(q, ok)} />
        )}
        {answered && (
          <div className={`feedback ${answered.ok ? 'good' : 'bad'}`} style={{ marginTop: 16 }} role="status">
            <div style={{ fontSize: 20, marginBottom: 4 }}>{answered.ok ? '✅ Correct!' : '💡 Not quite — here’s why:'}</div>
            <div style={{ fontWeight: 600 }}>{q.explain}</div>
          </div>
        )}
        {answered && <div className="row" style={{ marginTop: 14, justifyContent: 'flex-end' }}><button className="btn primary" onClick={next} autoFocus>{i + 1 >= round.length ? 'See my medal' : 'Next question ▸'}</button></div>}
      </div>
    </>
  )
}

function MixChallenge({ q, mix, setMix, locked, onCheck }: { q: Mix; mix: [number, number, number]; setMix: (m: [number, number, number]) => void; locked: boolean; onCheck: (ok: boolean) => void }) {
  const dist = Math.hypot(mix[0] - q.target[0], mix[1] - q.target[1], mix[2] - q.target[2])
  const close = Math.max(0, Math.round(100 - dist / 2.2))
  const [tries, setTries] = useState(0)
  return (
    <div>
      <div className="row" style={{ alignItems: 'stretch', marginBottom: 10 }}>
        <div className="swatch-big grow" style={{ background: rgb(...q.target), fontSize: 16, minHeight: 90 }}><span style={{ background: '#0008', padding: '2px 10px', borderRadius: 99, color: '#fff' }}>Target</span></div>
        <div className="swatch-big grow" style={{ background: rgb(...mix), fontSize: 16, minHeight: 90 }}><span style={{ background: '#0008', padding: '2px 10px', borderRadius: 99, color: '#fff' }}>Your mix</span></div>
      </div>
      {['Red', 'Green', 'Blue'].map((n, k) => (
        <Slider key={n} label={n} value={mix[k]} min={0} max={255} onChange={v => !locked && setMix(mix.map((x, j) => j === k ? v : x) as [number, number, number])}
          color={['#ff4d5e', '#3ee07a', '#4a8bff'][k]} track={['linear-gradient(90deg,#000,#ff2a2a)', 'linear-gradient(90deg,#000,#22ff55)', 'linear-gradient(90deg,#000,#3a6bff)'][k]} />
      ))}
      <div className="small" style={{ marginBottom: 4 }}>How close? <b>{close}%</b></div>
      <div className="bar" style={{ marginBottom: 12 }}><i style={{ width: `${close}%` }} /></div>
      {!locked && <div className="row">
        <button className="btn primary" onClick={() => { const ok = dist < 60; if (ok || tries >= 1) onCheck(ok); else setTries(t => t + 1) }}>Check my color</button>
        {tries > 0 && <span className="small" style={{ color: 'var(--y)' }}>Close-ish! Keep adjusting and check again (last try).</span>}
      </div>}
    </div>
  )
}

function VisualBox({ v }: { v: Visual }) {
  const [ref, s] = useSize<HTMLDivElement>()
  const cv = useRef<HTMLCanvasElement>(null)
  const aspect = v.kind === 'grid' ? `${v.w} / ${v.h}` : '1 / 1'
  useEffect(() => {
    const ctx = prep(cv.current, s.w, s.h, s.dpr); if (!ctx) return
    ctx.fillStyle = '#070b18'; ctx.fillRect(0, 0, s.w, s.h)
    if (v.kind === 'grid') {
      const c = s.w / v.w, cols = ['#ff4d5e', '#ffd447', '#3ee07a', '#4a8bff', '#a77bff', '#f06bc4', '#5fe6f5', '#ff9a3d']
      for (let y = 0; y < v.h; y++) for (let x = 0; x < v.w; x++) { ctx.fillStyle = cols[(x * 3 + y * 5) % cols.length]; ctx.fillRect(x * c + 3, y * c + 3, c - 6, c - 6) }
    } else if (v.kind === 'subpixel') drawSubpixels(ctx, 0, 0, s.w, ...v.c)
    else { ctx.fillStyle = rgb(...v.c); ctx.fillRect(0, 0, s.w, s.h) }
  }, [s, v])
  return <div ref={ref} className="fig" style={{ aspectRatio: aspect, width: v.kind === 'grid' ? 'min(100%, 300px)' : 160, margin: '0 auto 16px' }} role="img" aria-label="Question picture"><canvas ref={cv} /></div>
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 40 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 1.5, c: ['#ff4d5e', '#3ee07a', '#4a8bff', '#ffd447', '#f06bc4', '#5fe6f5'][i % 6], s: 6 + Math.random() * 8 })), [])
  return (
    <div aria-hidden style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <style>{`@keyframes fall{from{transform:translateY(-20px) rotate(0)}to{transform:translateY(520px) rotate(540deg);opacity:0}}`}</style>
      {bits.map((b, i) => <span key={i} style={{ position: 'absolute', top: 0, left: `${b.l}%`, width: b.s, height: b.s, background: b.c, borderRadius: 2, animation: `fall 2.4s ${b.d}s ease-in forwards` }} />)}
    </div>
  )
}
