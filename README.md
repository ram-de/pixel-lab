# Pixel Lab

A hands-on learning app for kids about the science inside screens: RGB light mixing, pixels, resolution, animation, a pixel art studio, and "Make It Move" (draw something, then animate it). It can also show everything on a real 16 × 16 LED panel (ESP32 + WLED).

- **Live:** https://pixel.sidira.ai (installable on iPad: Share → Add to Home Screen; works offline)
- **Setup guide (deploy, DNS, MQTT relay, WLED, local mode):** [docs/SETUP.md](docs/SETUP.md)

## How the lights work

| Mode | Where | How | Speed |
|---|---|---|---|
| 🌍 Anywhere | any browser, any network | app → MQTT broker (wss) → WLED's MQTT client | ~3 updates/s |
| 🏠 At home | page stored on the ESP32 (`/pixel.htm`), or `npm run dev`/`preview` on a computer at home | WebSocket to WLED, DDP realtime frames | ~8 updates/s |

Lights code: [src/lib/lights.ts](src/lib/lights.ts). Broker: [broker/](broker/).

## Develop

```bash
npm install
npm run dev          # local dev server; /wled is forwarded to the panel
npm run build        # production build (dist/)
npm run build:wled   # single-file build for the ESP32 (dist-wled/pixel.htm.gz)
npm run lint
```
