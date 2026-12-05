# Pixel Lab: setup guide

Everything you need to do by hand, in order. About an hour the first time.

```
iPad / any browser                      GitHub Pages
https://pixel.sidira.ai  ◄───────────── (static app, offline-capable PWA)
        │
        │  wss://mqtt.sidira.ai  (secure WebSocket, household code + pairing secret)
        ▼
Mosquitto + Caddy on a small server     ← one Docker Compose folder: broker/
        │
        │  MQTT, port 1883 (WLED has no TLS; its login can only use its own topic)
        ▼
ESP32 with WLED at home  →  16 × 16 LED panel

No internet?  http://pixellab.local/pixel.htm  — the same app stored on the ESP32 itself.
```

---

## 1. Put the code on GitHub and turn on Pages

1. Create an empty repository on GitHub under **ram-de**, for example `pixel-lab` (public or private both work with Pages on a paid plan; public works on the free plan).
2. Push this folder to it (branch `main`). The workflow in `.github/workflows/deploy.yml` builds and publishes the site on every push.
3. On GitHub: **Settings → Pages**
   - **Build and deployment → Source:** choose **GitHub Actions**.
   - **Custom domain:** type `pixel.sidira.ai` and click **Save**.
   - Wait until the DNS check is green, then tick **Enforce HTTPS** (the certificate can take up to an hour the first time).
4. Recommended, to stop anyone else claiming the name: your GitHub profile → **Settings → Pages → Add a domain**, enter `sidira.ai`, and add the TXT record it shows you.

## 2. DNS records (where sidira.ai is managed)

| Type  | Name    | Value                         | Notes |
|-------|---------|-------------------------------|-------|
| CNAME | `pixel` | `ram-de.github.io`            | The app. |
| A     | `mqtt`  | your server's IPv4 address    | The relay (step 3). |

If sidira.ai is on Cloudflare, set **both** records to **DNS only** (grey cloud). Cloudflare's proxy cannot carry WLED's MQTT port 1883, and GitHub needs to see the CNAME directly to issue the certificate.

## 3. The relay (MQTT broker)

**Recommended host:** the smallest shared-CPU server at **Hetzner Cloud** (about €4–5 a month including an IPv4 address; check current prices). Anything that runs Docker and has a public IPv4 works: DigitalOcean, Vultr, a Raspberry Pi at a friend's house with port forwarding, etc. Fly.io also works but needs a paid dedicated IPv4 for the raw MQTT port and more setup.

Free "hosted MQTT" services (HiveMQ Cloud, EMQX Serverless) do **not** work here: they require TLS, and WLED can only connect without TLS.

1. Create the server: **Ubuntu 24.04**, add your SSH key. Note its IPv4 address and add the `mqtt` A record above.
2. Log in and install Docker (official script) and a firewall:
   ```bash
   ssh root@YOUR_SERVER_IP
   curl -fsSL https://get.docker.com | sh
   ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 1883/tcp && ufw --force enable
   ```
3. Copy the `broker/` folder to the server (from your Mac, in this project folder):
   ```bash
   scp -r broker root@YOUR_SERVER_IP:/opt/pixellab-broker
   ```
4. On the server, set the relay's address and create your household:
   ```bash
   cd /opt/pixellab-broker
   echo "MQTT_DOMAIN=mqtt.sidira.ai" > .env
   ./add-household.sh home1
   ```
   It prints a **household code**, a **pairing secret** (for the app) and a **WLED username/password**. Save them in your password manager; they are not shown again.
5. Start it:
   ```bash
   docker compose up -d
   docker compose logs -f     # Ctrl+C to stop watching
   ```
   Caddy fetches the HTTPS certificate for `mqtt.sidira.ai` automatically (port 80 and 443 must be reachable).

**Security in short:** no anonymous access; every household has its own topic `pixellab/<code>/…`; the app's login may only *send* commands to that household and *read* whether the lights are online; the lights' login may only use that household's topics. The pairing secret is typed into the app once and stored only on that device; it is never in the public website code. The WLED login travels unencrypted (WLED cannot do TLS), but it can only read your own household's commands.

To add another household later: `./add-household.sh grandmas-house`.

## 4. WLED settings (on the ESP32)

Open http://pixellab.local (or http://192.168.86.75) → **Config → Sync Interfaces → MQTT**:

| Field | Value |
|---|---|
| Enable MQTT | ✓ |
| Broker | `mqtt.sidira.ai` |
| Port | `1883` |
| Username | the WLED username from step 3, e.g. `home1-wled` |
| Password | the WLED password from step 3 |
| Client ID | leave as it is |
| Device Topic | `pixellab/home1` |
| Group Topic | `pixellab/home1/all` |
| Publish on button press | off |
| Retain brightness & color messages | off |

Click **Save**. Then **Info** should show MQTT as connected within a minute.

Already done during setup (keep as is): **Config → 2D Configuration → Panel 0: 1st LED = Top / Right, Horizontal, Serpentine ✓, 16 × 16.**

Also set during setup: **Config → LED Preferences → Maximum PSU Current = 2500 mA** (automatic brightness limiter on). The panel runs from a 5 V 4 A supply that also powers the ESP32; at 3500 mA a bright full-panel picture reset the ESP32. A 1000 µF capacitor across the panel's 5 V and GND and a short, thick power lead to the ESP32 help further.

Recommended: in the Google Home app give the ESP32 a fixed address (**Wi-Fi → Settings → Advanced networking → DHCP IP reservations**, reserve `192.168.86.75`).

## 5. Connect the app

On the iPad, open **https://pixel.sidira.ai** in Safari → **Share → Add to Home Screen**. Open Pixel Lab from the home screen, then **Settings → 🌍 Anywhere**:

- Relay address: `wss://mqtt.sidira.ai`
- Household code: `home1`
- Pairing secret: the secret from step 3

Tap **Connect**. The dot turns green ("Lights connected!") once the relay is reached **and** the lights report that they are online. Tap **Test**: red line top-left, green top-right, blue bottom-left, white bottom-right.

## 6. Local mode (no internet needed)

The same app, stored on the ESP32, talking to the lights directly and faster (about 8 updates a second instead of about 3).

1. Download `https://pixel.sidira.ai/downloads/pixel.htm.gz` (or build it yourself: `npm run build:wled` → `dist-wled/pixel.htm.gz`, about 110 KB).
2. Open http://pixellab.local/edit, choose the file, click **Upload**. (If WLED asks for a settings PIN, unlock settings first.)
3. On any device on the home Wi-Fi, open **http://pixellab.local/pixel.htm**. Lights are on automatically ("🏠 At home").

## 7. The heart test

1. On the iPad, open Pixel Lab → **Pixel Art Studio**.
2. Make sure the size is **16 × 16** and the **Lights** button is yellow with a green dot.
3. Tap **Clear**, pick red, and draw a heart. Each stroke appears on the panel (within about a third of a second over the internet).
4. Tap **Send picture** to send the whole picture again in one go.
5. Try the other labs: **RGB Color Lab → Color the whole panel**, **Resolution Lab → Same screen, more pixels → Play 2 → 16**, and **Moving Pictures → Play on lights**.

## Troubleshooting

- **Panel goes dark and the lights disappear from Wi-Fi:** most likely the power supply dipped and the ESP32 reset. It should come back within a minute; if not, unplug it for 5 seconds. Keep Maximum PSU Current at 2500 mA.
- **WLED's own page says "Connection to light failed!" and nothing responds:** the ESP32's web server is stuck. Unplug it for 5 seconds. (This happened during development when the app sent JSON commands too quickly. The app now sends at most one JSON command at a time, but if it happens again, tell us what you were doing.)
- **Two devices showing different pictures:** the last device to change something wins. Nothing is resent in the background.
- **Dot stays yellow "Waiting for the lights…" in Anywhere mode:** the relay is fine but WLED is not connected to it. Check step 4 and WLED's **Info** page.
- **"Wrong household code or pairing secret":** re-type them (they are case-sensitive).

## For developers

```bash
npm install
npm run dev            # http://localhost:5173 — /wled is forwarded to the panel (WLED_URL=http://<ip> to change)
npm run build          # dist/ for GitHub Pages
npm run build:wled     # dist-wled/pixel.htm.gz for the ESP32
npm run preview        # serves dist/ on the home network (also forwards /wled), e.g. for testing on the iPad
```

Local broker test: `broker/docker-compose.local.yml` runs Mosquitto with its WebSocket port on `ws://localhost:9001`.
