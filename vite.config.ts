import react from '@vitejs/plugin-react'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { defineConfig, type Plugin, type ProxyOptions } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Local testing relay: the dev/preview server forwards /wled/* to the LED panel on the
// home network, so the app (on this computer or an iPad on the same Wi-Fi) can drive it
// without a broker. Override the address with WLED_URL=http://<panel-ip> npm run dev
const wled = process.env.WLED_URL ?? 'http://192.168.86.75'
const proxy: Record<string, ProxyOptions> = {
  '/wled': {
    target: wled, changeOrigin: true, ws: true, rewrite: p => p.replace(/^\/wled/, ''),
    // One log line per request so we can see which device is talking to the lights.
    configure: px => {
      px.on('proxyRes', (res, req) => console.log(`[wled] ${req.socket.remoteAddress} ${req.method} ${req.url} -> ${res.statusCode}`))
      px.on('proxyReqWs', (_p, req) => console.log(`[wled] ${req.socket.remoteAddress} WebSocket ${req.url}`))
      px.on('error', (err, req) => console.log(`[wled] ${req.socket?.remoteAddress} ${req.method} ${req.url} -> ERROR ${err.message}`))
    },
  },
}

// Log page loads from other devices (e.g. the iPad) so we can see them arrive.
const logDevices: Plugin = {
  name: 'log-devices',
  configurePreviewServer(server) {
    server.middlewares.use((req, _res, next) => {
      const ip = req.socket.remoteAddress ?? ''
      if (!/^(::1|127\.|::ffff:127\.)/.test(ip) && !req.url?.startsWith('/wled')) console.log(`[page] ${ip} ${req.method} ${req.url} ${req.headers['user-agent']?.match(/\((\w+)/)?.[1] ?? ''}`)
      next()
    })
  },
}

// Stamp the service worker with a build id so every deploy gets a fresh offline cache.
const stampServiceWorker: Plugin = {
  name: 'stamp-sw',
  apply: 'build',
  closeBundle() {
    const file = resolve(import.meta.dirname, 'dist', 'sw.js')
    if (existsSync(file)) writeFileSync(file, readFileSync(file, 'utf8').replaceAll('__BUILD_ID__', Date.now().toString(36)))
  },
}

// "Local mode": the whole app as ONE gzipped file stored on the ESP32 (npm run build:wled).
// WLED serves dist-wled/pixel.htm.gz at http://pixellab.local/pixel.htm (wled00/file.cpp).
// Same address as the lights, so it works on home Wi-Fi with no relay and no internet.
const forPanel = process.env.VITE_TARGET === 'wled'
const panelPage: Plugin = {
  name: 'panel-page',
  apply: 'build',
  transformIndexHtml: html => html
    .replace(/\s*<link rel="(manifest|apple-touch-icon|icon)"[^>]*>/g, '') // no extra files on the ESP32
    .replace(/\s*<link rel="preconnect"[^>]*>/g, '').replace(/\s*<link href="https:\/\/fonts[^>]*>/g, ''), // works offline
  closeBundle() {
    const html = readFileSync(resolve(import.meta.dirname, 'dist-wled', 'index.html'))
    writeFileSync(resolve(import.meta.dirname, 'dist-wled', 'pixel.htm.gz'), gzipSync(html, { level: 9 }))
    console.log(`pixel.htm.gz: ${(gzipSync(html, { level: 9 }).length / 1024).toFixed(0)} KB (upload this to WLED)`)
  },
}

export default defineConfig(forPanel ? {
  base: './',
  plugins: [react(), viteSingleFile(), panelPage],
  publicDir: false,
  resolve: { alias: { mqtt: resolve(import.meta.dirname, 'src/lib/mqtt-stub.ts') } },
  build: { outDir: 'dist-wled', sourcemap: false },
} : {
  base: './',
  plugins: [react(), logDevices, stampServiceWorker],
  build: { assetsDir: 'assets', sourcemap: false },
  server: { host: true, proxy },
  preview: { host: true, proxy },
})
