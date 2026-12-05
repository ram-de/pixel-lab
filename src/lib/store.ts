import { useEffect, useState } from 'react'

// Everything is stored on this device only. No accounts, no servers.
const KEY = 'pixel-lab:v1'

export interface Artwork { id: string; name: string; size: number; pixels: (string | null)[]; savedAt: number }
export interface Progress {
  visited: Record<string, boolean>
  medals: { bronze: number; silver: number; gold: number }
  bestScore: number
  mastered: Record<string, boolean>
  rounds: number
  art: Artwork[]
  artDraft?: { size: number; pixels: (string | null)[] }
  moveDraft?: { frames: (string | null)[][]; motion: 'none' | 'left' | 'right' | 'up' | 'down' | 'bounce'; fps: number }
}

const blank: Progress = { visited: {}, medals: { bronze: 0, silver: 0, gold: 0 }, bestScore: 0, mastered: {}, rounds: 0, art: [] }

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(blank)
    return { ...structuredClone(blank), ...JSON.parse(raw) }
  } catch { return structuredClone(blank) }
}

let state: Progress = load()
const subs = new Set<(p: Progress) => void>()

export function getProgress() { return state }
export function updateProgress(fn: (p: Progress) => Progress) {
  state = fn(state)
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* storage full or blocked: keep in memory */ }
  subs.forEach(s => s(state))
}
export function useProgress(): Progress {
  const [p, setP] = useState(state)
  useEffect(() => { subs.add(setP); return () => { subs.delete(setP) } }, [])
  return p
}
export function resetProgress() { updateProgress(() => structuredClone(blank)) }
