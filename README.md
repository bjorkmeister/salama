# ⚡ Salama – your own Tesla dashboard and remote control

Salama is a Tesla app that runs in the browser and is hosted for free on **GitHub Pages**.
It uses Tesla's official **Fleet API**. Commands are signed with your own key using Tesla's
**Vehicle Command Protocol**, which newer cars require. You don't need your own server or
database, only a small free Cloudflare Worker that relays the requests.

> **Try it now:** [open the demo](https://bjorkmeister.github.io/salama/?demo&lang=en). It runs in
> your browser with a simulated car, so you don't need a Tesla account and nothing is sent to Tesla.
> You can also open the [app itself](https://bjorkmeister.github.io/salama/) and choose **Try the demo**.

> **Language:** the app is available in **English** and **Finnish**. Switch with **Suomi / English**
> on the start page or under **More → Car → Appearance and account**. New users get the language of
> their browser. The setup steps below use the English button names.

## Features

| Section | What you can do |
|---|---|
| **Home** | Top-down view of the car in its own colour (doors, trunks, windows, charge cable, tyre pressures, seat heating through the glass roof), status icons, battery and range, quick actions, media and location |
| **Climate** | Climate on and off, temperature, seat heating (rear too), seat ventilation, steering wheel heating, automatic seat and wheel heating, max defrost, Keep / Dog / Camp mode, Bioweapon Defense Mode, Cabin Overheat Protection (mode and temperature), preconditioning schedules |
| **Charging** | Start and stop, charge port, charge limit, charging current, standard or max range, scheduled departure (preconditioning and off-peak charging), charge schedules, nearest Superchargers and navigation to them |
| **Weather and departure** | Weather forecast at the car's location and for your departure time, preconditioning advice based on the temperature (duration, max defrost, seat and wheel heating), scheduling preconditioning in the car and *Warm now* with one tap (Open-Meteo) |
| **Smart charging** | Fetches Finnish spot electricity prices by the hour, finds the cheapest charging window before your departure time and saves it to the car as a charge schedule |
| **Price watch** | Turn it on and choose a condition: the cheapest hours before departure, or every hour below a price limit (c/kWh). When new spot prices are published, Salama saves the matching hours to the car as charge schedules. The car then charges on its own, even with the browser closed |
| **Map** | Car location and heading, sending an address or map point to the car's navigation, nearest Supercharger, HomeLink |
| **Security** | Lock, frunk and trunk, windows, sunroof, Cybertruck tonneau, Sentry Mode, Guest Mode, Valet Mode, PIN to Drive, Speed Limit Mode, keyless driving |
| **Scenes** | Several commands with one tap: *Ready to go*, *Parking*, *Road trip* and *Dog in the car*. They also work as shortcut links (`?scene=lahto`) for your home screen or iPhone Shortcuts |
| **Stats** | Distance driven, consumption (Wh/km), vampire drain, charging sessions, range at 100 %, battery level and Supercharger costs. History is stored in the browser and can be exported as CSV |
| **More** | Setup wizard, car name and colour, power saving, accessory power, Boombox, child lock, erasing user data, software update scheduling, **every Fleet API data endpoint** (service, alerts, drivers, warranty, charging history, options…), a **command console** (about 80 commands) and a **REST console** |

Also included: English and Finnish user interface, dark and light themes, a mobile layout (you can add it to your home screen),
automatic wake-up when sending a command, and cached data while the car is asleep.

## How it works

```
Browser (GitHub Pages: <username>.github.io/salama/)
  │   commands are signed in the browser with your own key (ECDH P-256 + HMAC-SHA256)
  ▼
Your Cloudflare Worker (CORS proxy, free)
  ├─► auth.tesla.com / fleet-auth…           sign-in (OAuth 2.0 + PKCE)
  ├─► fleet-api.prd.eu.vn.cloud.tesla.com    data (REST) and signed commands (signed_command)
  │                                          → the car checks the signature against your virtual key
  ├─► api.porssisahko.net / api.spot-hinta.fi   spot electricity prices (if the browser can't fetch them directly)
  └─► api.open-meteo.com                      weather forecast (if the browser can't fetch it directly)

<username>.github.io/.well-known/appspecific/com.tesla.3p.public-key.pem  ← Tesla reads your public key here
```

* **Your tokens, key and driving history stay in your own browser** (`localStorage`). Requests go
  to Tesla through your own Worker. The app also fetches electricity prices, weather and
  OpenStreetMap map tiles.
* Tesla's sign-in server does not allow requests straight from a browser (CORS), so the Worker is
  required. It only relays requests to Tesla, the price services and the weather service, and only
  from your own page.
* Command signing (`js/vcp.js`) follows Tesla's official SDK
  ([teslamotors/vehicle-command](https://github.com/teslamotors/vehicle-command)). It is tested
  against Tesla's own Go verifier: all 77 signed commands, session resync and encrypted responses
  (`tests/run.sh`).

## Sharing Salama with a friend

Everyone needs **their own copy**: their own GitHub repo, their own app in Tesla's developer portal,
their own Cloudflare Worker and their own key. Keys and sign-ins cannot be shared, and you should
never give anyone your Client Secret or private key.

Send your friend the link to this repository and ask them to:

1. **Fork** it on GitHub. Keep the repo name `salama` if they want the address
   `https://<username>.github.io/salama/`.
2. Follow the setup below, replacing `<username>` with **their own** GitHub username everywhere.

Setup takes about 30 minutes. Your friend needs a GitHub account, a Tesla account (as the car's
owner), a free Cloudflare account and a phone with the Tesla app.

## Setup

### 1. GitHub Pages (two repos)

**a) The app**: the forked repo, e.g. `salama` → `https://<username>.github.io/salama/`

* In the repo, open **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**.

**b) The public key**: a repo named exactly **`<username>.github.io`**

Tesla always fetches the public key from the **root of the domain**:
`https://<username>.github.io/.well-known/appspecific/com.tesla.3p.public-key.pem`.
Only a repo named `<username>.github.io` can publish to the root. Pages from other repos
(e.g. `/salama/`) keep working normally when this repo exists.

* Create a repo named `<username>.github.io` (Public, empty).
* Turn on Pages for it the same way.
* You add the key file to this repo in step 4. At the same time, add an empty file named
  `.nojekyll`. Without it, GitHub won't publish the `.well-known` folder.

> If the app itself lives in the `<username>.github.io` repo, everything goes into that one repo.

### 2. App in Tesla's developer portal

Create an app at [developer.tesla.com](https://developer.tesla.com):

* **Application name**: e.g. `Salama`
* **Description** (max 150 characters), e.g.:
  `Personal web dashboard and remote control for my own Tesla. Shows vehicle status and sends signed commands via Fleet API.`
* **Purpose of usage**, e.g.:
  `Non-commercial personal use only. I am the sole user and I only access my own vehicle. Tokens and keys are stored only in my own browser; no data is collected or shared.`
* **OAuth grant types**: Authorization Code and Client Credentials
* **Allowed Origin**: `https://<username>.github.io` (no trailing slash)
* **Redirect URI**: `https://<username>.github.io/salama/` (exactly the app's address, with a trailing slash)
* **Scopes**: Vehicle Information, Vehicle Location, Vehicle Commands, Vehicle Charging Management
* **Billing details**: optional (see *Good to know*)

Copy the **Client ID** and **Client Secret** somewhere safe. Don't add them to the repo.

### 3. Cloudflare Worker (CORS proxy)

In the browser, about 5 minutes:

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com). A free account is enough.
2. **Workers & Pages → Create → Start with Hello World**, name it e.g. `salama-proxy` → **Deploy**.
3. **Edit code**: delete everything and paste in the contents of
   [`worker/cors-proxy.js`](worker/cors-proxy.js) → **Deploy**.
4. **Settings → Variables and Secrets → Add**:
   * Key: `ALLOWED_ORIGINS`
   * Value: `https://<username>.github.io` (no trailing slash and no `/salama`)
   * Type: Text → **Deploy**
5. Copy the Worker's address. It looks like `https://salama-proxy.<account>.workers.dev`.

<details><summary>Alternative: from the command line (wrangler)</summary>

```bash
cd worker
# edit wrangler.toml: ALLOWED_ORIGINS = "https://<username>.github.io"
npx wrangler deploy
```
</details>

> Optional: you can also store the Client Secret in the Worker as a secret named `CLIENT_SECRET`
> (Type: Secret). The Worker then adds it to the sign-in token exchange itself.

> When you update Salama to a newer version, paste the latest `worker/cors-proxy.js` into the
> Worker too if it has changed. For example, the price and weather services were added later.

### 4. The rest happens in the app: More → Setup

1. **Settings**: enter the Client ID and Client Secret, choose **Europe (EU)** as the
   region, paste the Worker address into the **CORS proxy** field → **Save**. The Redirect URI and Domain fill in automatically.
2. **Create key pair** → **Download public key**. Add the
   file to the `<username>.github.io` repo at the path
   `.well-known/appspecific/com.tesla.3p.public-key.pem`. In GitHub's web interface:
   *Add file → Create new file*, type the full path as the name and paste in the contents.
   Wait a minute: the app shows **"published and matches ✓"**.
3. **Register now**. You do this once, and Tesla links the public key to your app.
   Alternatively, run this script on your own computer:
   ```bash
   CLIENT_ID=... CLIENT_SECRET=... DOMAIN=<username>.github.io ./scripts/register-partner.sh
   ```
4. **Sign in with Tesla** and accept all permissions.
5. **Add the virtual key to the car**: open `https://tesla.com/_ak/<username>.github.io` on the
   phone that has the Tesla app, and approve the key with your key card in the car.
6. **Test connection**. Then try something harmless, such as flashing the lights.

> **Back up your private key** (Setup → **Export private key**).
> You need it to use the app on another device (**Import key (.pem)**, then sign in).
> **Never add the private key to any repo.**

## Using the price watch

The price watch is on the **Charging** tab. It uses Finnish spot
prices.

1. Turn on the switch and choose a condition:
   * **Cheapest hours before departure**: Salama calculates how
     many hours the car needs to reach its charge limit and picks the cheapest hours before the
     time you set.
   * **When the price is below the limit**: every hour at or below
     your price limit in c/kWh.
2. When new prices are available, Salama wakes the car once, removes the old price-watch schedules
   and saves new one-time charge schedules named `Salama: hintavahti`. The car then starts and
   stops charging by itself, even when the browser is closed, and stops at its own charge limit.

Good to know:

* The browser can't run in the background, so prices are only checked while Salama is open: when
  you open it, and every few hours while it stays open. Tomorrow's prices come out at about
  14:00 Finnish time, so **open Salama once in the afternoon or evening** to schedule the next
  night.
* Price fetches don't use the Tesla API. Salama contacts the car only when there are new prices,
  usually once a day.
* Schedules are tied to the car's location at the time they are saved, so save them while the car
  is at home. Up to 6 schedules are saved at a time.
* Turning the price watch off offers to remove its schedules from the car.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| *"The browser blocked the request (probably CORS)"* | The CORS proxy isn't set, its address is wrong, or the Worker's `ALLOWED_ORIGINS` doesn't match exactly (`https://<username>.github.io`) |
| Published key *"not found on this site yet"* | The `<username>.github.io` repo is missing Pages or `.nojekyll`, or the file path is wrong |
| Published key *"does NOT match"* | The repo has a different key than the browser. Download the public key again or import the right private key |
| *"The car doesn't recognise this key"* | The virtual key hasn't been added to the car (step 4.5), or the key was changed afterwards |
| Sign-in returns an error | The Redirect URI doesn't match the value in the developer portal (check the trailing slash) |
| Chrome shows *"Dangerous site"* | Google's automatic check may treat a page that talks about Tesla sign-in as phishing. The page never asks for your password. Report the mistake at [safebrowsing.google.com/safebrowsing/report_error](https://safebrowsing.google.com/safebrowsing/report_error/). The warning doesn't stop Tesla from reading the key |
| Spot prices or weather don't load | Update the Worker code to the latest `worker/cors-proxy.js` |

## Good to know

* **The Fleet API is paid.** Tesla charges for data requests, commands and wake-ups, but the
  monthly free allowance for personal use is usually enough. Check current pricing at
  developer.tesla.com. Salama saves calls: it only refreshes while the page is visible and the car
  is awake, and it doesn't wake the car on its own, except for the price watch's once-a-day
  scheduling. The refresh interval is adjustable.
* **Statistics only build up while the app is open**, and they are stored in that browser.
  Continuous logging (like TeslaMate) would need Tesla's Fleet Telemetry streaming and a server.
* **Older Model S/X (before 2021)** don't support signed commands. In that case choose
  **Command method → REST** in the settings.
* Some features depend on the car: seat ventilation, sunroof, tonneau, Boombox and HomeLink.
* Spot prices, smart charging and the price watch use Finnish electricity prices (c/kWh including
  VAT; transfer fees and the retailer's margin are not included).

## Development

There is no build step: just HTML, CSS and ES modules.

```bash
python3 -m http.server 8000     # open http://localhost:8000 → Try the demo
./tests/run.sh                  # signing test against Tesla's official verifier (go + node)
```

| File | Contents |
|---|---|
| `js/vcp.js` | Vehicle Command Protocol: session, ECDH, HMAC signing, decoding responses |
| `js/commands.js` | All vehicle commands: REST parameters → protobuf |
| `js/api.js` | Fleet API client, OAuth + PKCE, partner registration |
| `js/keys.js` | Creating, importing and exporting keys (WebCrypto, PEM) |
| `js/vehicle.js` | Data requests, wake-up, command routing (signed / REST) |
| `js/car.js` | Car drawing and status icons |
| `js/features.js` | Scenes, smart charging and statistics |
| `js/spot.js` | Spot electricity prices and the cheapest charging window |
| `js/autocharge.js` | Price watch: automatically scheduling cheap hours in the car |
| `js/weather.js` | Weather forecast and preconditioning advice |
| `js/history.js` | Local history and statistics |
| `js/charts.js` | Charts |
| `js/app.js`, `views.js`, `more.js`, `ui.js` | User interface (texts are written in Finnish in the code) |
| `js/i18n.js`, `js/i18n-en.js` | Language selection and the English translations. When you add text to the interface, add its English version to `js/i18n-en.js` |
| `js/demo.js` | Simulated car |
| `proto/tesla.json` | Tesla's protobuf definitions in protobufjs format |
| `worker/` | CORS proxy (Cloudflare Worker) |
| `scripts/register-partner.sh` | Partner registration from the command line |
| `tests/` | Signing test against Tesla's official verifier |
| `vendor/` | protobufjs (BSD-3) and Leaflet (BSD-2) |

Salama is an independent hobby project. It is not made or endorsed by Tesla, Inc. Maps:
© OpenStreetMap contributors.
