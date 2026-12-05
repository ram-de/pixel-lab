// Optional host features. When this app runs inside the Claude artifact viewer,
// downloads go through the viewer's "downloads" capability. Elsewhere we fall back
// to a normal browser download link.
interface Downloads { save(r: { filename: string; data: Blob | string }): Promise<{ status: string }> }
type ClaudeHost = { use(name: string): Promise<unknown> }

let dl: Promise<Downloads | null> | null = null
export function getDownloads(): Promise<Downloads | null> {
  if (dl) return dl
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (!host?.use) return Promise.resolve(null)
  dl = host.use('downloads').then(x => (x as Downloads) ?? null).catch(() => null)
  return dl
}

/** Returns 'saved' | 'declined' | 'fallback' (caller should show the image to save by hand). */
export async function saveFile(filename: string, blob: Blob): Promise<'saved' | 'declined' | 'fallback'> {
  const d = await getDownloads()
  if (d) {
    try { await d.save({ filename, data: blob }); return 'saved' } catch (e) {
      const code = (e as { code?: string })?.code
      if (code === 'declined') return 'declined'
      return 'fallback'
    }
  }
  // Not inside an artifact viewer: try an ordinary download link (works in a normal browser / installed PWA).
  const inFrame = window.self !== window.top
  if (!inFrame) {
    try {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url; a.download = filename
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      return 'saved'
    } catch { /* fall through */ }
  }
  return 'fallback'
}
