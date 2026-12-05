import type { ReactNode } from 'react'

export function Slider(props: {
  label: ReactNode; value: number; min: number; max: number; step?: number
  onChange: (v: number) => void; display?: ReactNode; color?: string; track?: string; id?: string; aria?: string
}) {
  const { label, value, min, max, step = 1, onChange, display, color, track, id, aria } = props
  return (
    <label className="slider" style={{ ['--thumb' as string]: color, ['--track' as string]: track }}>
      <span className="top"><span>{label}</span><output>{display ?? value}</output></span>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-label={aria}
        onChange={e => onChange(Number(e.target.value))} />
    </label>
  )
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="note" role="note"><span aria-hidden>🔬</span><span>{children}</span></div>
}

export function SimNote() {
  return <Note><b>Simulation:</b> these R, G, B stripes are a simplified picture. Real screens arrange their subpixels in many different shapes and patterns.</Note>
}

export type IconName = 'palette' | 'microscope' | 'monitor' | 'grid' | 'brush' | 'trophy' | 'film' | 'book' | 'back' | 'undo' | 'redo' | 'trash' | 'eraser' | 'pencil' | 'save' | 'download' | 'upload' | 'play' | 'pause' | 'fill' | 'bulb' | 'gear' | 'send' | 'move'

export function Icon({ name, color = 'currentColor', size = 28 }: { name: IconName; color?: string; size?: number }) {
  const p = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const paths: Record<IconName, ReactNode> = {
    palette: <><path {...p} d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 2-2 0-.6-.3-1-.6-1.4-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4c0-4.2-4-7.5-9-7.5z" /><circle cx="7.5" cy="11" r="1.3" fill={color} /><circle cx="10" cy="7" r="1.3" fill={color} /><circle cx="14.5" cy="7" r="1.3" fill={color} /><circle cx="7.8" cy="15" r="1.3" fill={color} /></>,
    microscope: <><path {...p} d="M6 21h12M9 18h6M10 3h3v7h-3zM11.5 10v3M14 6.5a6 6 0 0 1 2.5 11.5" /><path {...p} d="M9 13h5" /></>,
    monitor: <><rect {...p} x="3" y="4" width="18" height="12" rx="2" /><path {...p} d="M9 20h6M12 16v4" /></>,
    grid: <><rect {...p} x="3" y="3" width="18" height="18" rx="2" /><path {...p} d="M3 9h18M3 15h18M9 3v18M15 3v18" /></>,
    brush: <><path {...p} d="M18.5 2.5l3 3-9 9-3-3zM9.5 11.5l3 3c-.5 3-3 5.5-6.5 5.5H3c1.5-1 2-2.5 2-4 0-2.5 2-4.5 4.5-4.5z" /></>,
    trophy: <><path {...p} d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v3M9 20h6l-1-4h-4z" /></>,
    film: <><rect {...p} x="3" y="4" width="18" height="16" rx="2" /><path {...p} d="M7 4v16M17 4v16M3 8h4M3 12h4M3 16h4M17 8h4M17 12h4M17 16h4" /></>,
    book: <><path {...p} d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5zM4 19.5A1.5 1.5 0 0 0 5.5 21H20M8 7h8M8 11h6" /></>,
    back: <path {...p} d="M15 5l-7 7 7 7" />,
    undo: <path {...p} d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
    redo: <path {...p} d="M15 14l5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />,
    trash: <path {...p} d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3" />,
    eraser: <path {...p} d="M8 20h12M5 15l9-10 6 6-8 9H8z" />,
    pencil: <path {...p} d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4" />,
    save: <path {...p} d="M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 3v5h7V3M8 21v-7h8v7" />,
    download: <path {...p} d="M12 4v11M7 10l5 5 5-5M4 20h16" />,
    upload: <path {...p} d="M12 16V5M7 10l5-5 5 5M4 20h16" />,
    play: <path d="M7 4l13 8-13 8z" fill={color} />,
    pause: <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill={color} />,
    fill: <path {...p} d="M5 11l7-7 7 7-7 7zM19 15s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4" />,
    bulb: <path {...p} d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />,
    gear: <><circle {...p} cx="12" cy="12" r="3" /><path {...p} d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>,
    send: <path {...p} d="M4 12l16-8-6 16-3-6zM11 14l9-10" />,
    move: <><rect {...p} x="3" y="8" width="8" height="8" rx="1.5" /><path {...p} d="M14 9h4M15 12h6M14 15h4M19 9.5l2 2.5-2 2.5" /></>,
  }
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>{paths[name]}</svg>
}

export function TopBar({ title, icon, color, onBack }: { title: string; icon: IconName; color: string; onBack: () => void }) {
  return (
    <div className="topbar">
      <button className="back" onClick={onBack} aria-label="Back to home"><Icon name="back" size={22} />Home</button>
      <div className="title"><span className="icon-badge"><Icon name={icon} color={color} /></span><h2>{title}</h2></div>
    </div>
  )
}

/** Little coloured dot: green = lights connected, yellow = trying, red = problem, grey = off. */
export function LightsDot({ status }: { status: 'off' | 'connecting' | 'ok' | 'error' }) {
  const label = { off: 'Lights off', connecting: 'Connecting to lights', ok: 'Lights connected', error: 'Lights not connected' }[status]
  return <span className={`dot ${status}`} role="img" aria-label={label} title={label} />
}
