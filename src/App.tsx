import { useEffect, useState } from 'react'
import { Icon, type IconName } from './components/ui'
import { updateProgress, useProgress } from './lib/store'
import RgbLab from './sections/RgbLab'
import Microscope from './sections/Microscope'
import Resolution from './sections/Resolution'
import BuildScreen from './sections/BuildScreen'
import ArtStudio from './sections/ArtStudio'
import Motion from './sections/Motion'
import Dictionary from './sections/Dictionary'
import Quiz from './sections/Quiz'
import Settings from './sections/Settings'
import MakeItMove from './sections/MakeItMove'
import { LightsDot } from './components/ui'
import { useLights } from './lib/lights'

export interface Section { id: string; title: string; sub: string; icon: IconName; color: string }
export const SECTIONS: Section[] = [
  { id: 'rgb', title: 'RGB Color Lab', sub: 'Mix your own colors', icon: 'palette', color: '#f06bc4' },
  { id: 'microscope', title: 'Pixel Microscope', sub: 'Zoom inside a picture', icon: 'microscope', color: '#5fe6f5' },
  { id: 'resolution', title: 'Resolution Lab', sub: 'Make pictures sharper', icon: 'monitor', color: '#3ee07a' },
  { id: 'screen', title: 'Build a Screen', sub: 'Explore rows and columns', icon: 'grid', color: '#ffd447' },
  { id: 'art', title: 'Pixel Art Studio', sub: 'Draw your own pictures', icon: 'brush', color: '#a77bff' },
  { id: 'motion', title: 'Moving Pictures', sub: 'See how animation works', icon: 'film', color: '#ff9a3d' },
  { id: 'move', title: 'Make It Move', sub: 'Draw it, then animate it', icon: 'move', color: '#5fe6f5' },
  { id: 'dictionary', title: 'Learning Dictionary', sub: 'Pixel words explained', icon: 'book', color: '#4a8bff' },
  { id: 'quiz', title: 'Science Quiz', sub: 'Earn learning medals', icon: 'trophy', color: '#ffd447' },
]

const read = () => {
  const h = location.hash.replace('#', '')
  return h === 'settings' || SECTIONS.some(s => s.id === h) ? h : 'home'
}

export default function App() {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    if (SECTIONS.some(s => s.id === route)) updateProgress(p => p.visited[route] ? p : { ...p, visited: { ...p.visited, [route]: true } })
  }, [route])

  const go = (id: string) => {
    if (location.hash.replace('#', '') === id) { setRoute(read()); return }
    location.hash = id
  }
  const sec = SECTIONS.find(s => s.id === route)
  const back = () => go('home')

  return (
    <div className="wrap">
      {route === 'home' && <Home go={go} />}
      {route === 'settings' && <Settings onBack={back} />}
      {sec && route === 'rgb' && <RgbLab sec={sec} onBack={back} />}
      {sec && route === 'microscope' && <Microscope sec={sec} onBack={back} />}
      {sec && route === 'resolution' && <Resolution sec={sec} onBack={back} />}
      {sec && route === 'screen' && <BuildScreen sec={sec} onBack={back} />}
      {sec && route === 'art' && <ArtStudio sec={sec} onBack={back} />}
      {sec && route === 'motion' && <Motion sec={sec} onBack={back} />}
      {sec && route === 'move' && <MakeItMove sec={sec} onBack={back} />}
      {sec && route === 'dictionary' && <Dictionary sec={sec} onBack={back} />}
      {sec && route === 'quiz' && <Quiz sec={sec} onBack={back} />}
    </div>
  )
}

const LOGO = ['#ff4d5e', '#3ee07a', '#4a8bff', '#ffd447', '#ffffff', '#f06bc4', '#5fe6f5', '#ff9a3d', '#a77bff']

function Home({ go }: { go: (id: string) => void }) {
  const p = useProgress()
  const visited = Object.keys(p.visited).length
  const mastered = Object.keys(p.mastered).length
  const lights = useLights()
  return (
    <>
      <header className="hero">
        <div className="logo" aria-hidden>{LOGO.map((c, i) => <span key={i} style={{ background: c, animationDelay: `${i * 0.3}s` }} />)}</div>
        <div>
          <h1>Pixel Lab</h1>
          <p>Discover the science inside your screen</p>
        </div>
        <button className="btn gear" onClick={() => go('settings')} aria-label="Settings">
          {lights.on && <LightsDot status={lights.status} />}<Icon name="gear" size={24} />Settings
        </button>
      </header>
      <nav className="tiles" aria-label="Labs">
        {SECTIONS.map(s => (
          <button key={s.id} className="tile" onClick={() => go(s.id)}>
            <Icon name={s.icon} color={s.color} size={46} />
            {p.visited[s.id] && <span className="done">Explored ✓</span>}
            <h3>{s.title}</h3>
            <p>{s.sub}</p>
          </button>
        ))}
      </nav>
      <div className="progress-strip">
        <span><b style={{ color: 'var(--ink)' }}>{visited} of {SECTIONS.length}</b> labs explored</span>
        <span>·</span>
        <span><b style={{ color: 'var(--ink)' }}>{mastered}</b> quiz questions mastered</span>
        <span>·</span>
        <span className="medal">🥇 {p.medals.gold}</span>
        <span className="medal">🥈 {p.medals.silver}</span>
        <span className="medal">🥉 {p.medals.bronze}</span>
        <span className="grow" />
        <span className="small">Saved on this device only · no ads · no accounts</span>
      </div>
    </>
  )
}
