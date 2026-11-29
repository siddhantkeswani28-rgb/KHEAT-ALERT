<div align="center">

# 🌾 KhetAlert

**Open-source multi-hazard early warning and rescue planner for the villages of Vidarbha, Maharashtra.**

Heatwave · Flood · Lightning · Fire · Earthquake — in English, हिंदी and मराठी.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-15-black?logo=next.js)](https://nextjs.org)
[![Open data](https://img.shields.io/badge/data-Open--Meteo%20·%20USGS%20·%20NASA%20FIRMS-blue)](#-data-sources)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

</div>

---

## Why KhetAlert?

Farmers in Vidarbha face brutal heatwaves, sudden floods on the Wainganga and Wardha rivers, deadly lightning during sowing season and forest fires near Tadoba. Official warnings exist, but they are often district-wide, in English, and hard to act on.

KhetAlert turns **free, open data** into a simple, village-level risk score for each hazard, explains *why* the score is high, and tells people what to do — in their own language.

> ⚠️ **Advisory only.** KhetAlert is experimental. Always follow official [IMD](https://mausam.imd.gov.in/nagpur/) and [NDMA](https://ndma.gov.in/) guidance, and call **112** in an emergency.

## ✨ Features

- **Live risk scores (0–100)** for 5 hazards across 11 Vidarbha districts, refreshed every 15 minutes
- **"Why this score"** — every number comes with plain-language factors (temperature, CAPE, rainfall, river discharge, nearby quakes)
- **Interactive district map** with a hazard switcher
- **Rescue planner** that ranks cut-off-risk villages by population and vulnerability
- **Trilingual UI** — English, Hindi, Marathi
- **AI assistant (Claude)** that explains risk and gives safety steps in the user's language
- **Printable one-page briefing** for gram panchayats and officials
- **Graceful fallback** — if a data source is down, the app keeps working and says so

## 📡 Data sources

All free and open. No paid API is required.

| Hazard | Source | Key needed? |
|---|---|---|
| Heatwave, lightning, rain, fire weather | [Open-Meteo Forecast API](https://open-meteo.com/) | No |
| River flooding | [Open-Meteo Flood API](https://open-meteo.com/en/docs/flood-api) (GloFAS) | No |
| Earthquakes (recent activity only) | [USGS Earthquake API](https://earthquake.usgs.gov/fdsnws/event/1/) | No |
| Active fires (satellite) | [NASA FIRMS](https://firms.modaps.eosdis.nasa.gov/) | Free `FIRMS_MAP_KEY` (optional) |
| AI assistant | [Claude API](https://console.anthropic.com/) | `ANTHROPIC_API_KEY` (optional) |

> 🔑 **Bring your own key.** The AI assistant is optional and uses the API key of whoever runs the app. If you self-host KhetAlert, add your own `ANTHROPIC_API_KEY`; without one, everything else still works and the assistant simply says it isn't configured.

### How scores are calculated

| Hazard | Method |
|---|---|
| 🔥 Heatwave | Max temperature / feels-like over 3 days, scaled 32 °C → 46 °C (IMD heatwave threshold 40 °C) |
| ⚡ Lightning | Peak CAPE (storm energy) + forecast thunderstorm hours |
| 🌊 Flood | The higher of 3-day rainfall (150 mm = max) and river discharge vs its 60-day median |
| 🌲 Fire | NASA FIRMS detections within 25 km if a key is set, otherwise a hot-dry-windy weather index |
| 🌍 Earthquake | Size and distance of M2.5+ quakes within 300 km in the last 90 days. **Earthquakes cannot be predicted.** |

The logic lives in [`lib/live-hazards.js`](lib/live-hazards.js) — improvements are very welcome.

## 🚀 Getting started

**Requirements:** Node.js 18+ and Yarn. MongoDB is only needed for accounts, reports and SOS features.

```bash
git clone https://github.com/siddhantkeswani28-rgb/KHEAT-ALERT.git
cd KHEAT-ALERT
yarn install
cp .env.example .env.local   # add keys if you have them (all optional)
yarn dev
```

Open <http://localhost:3000>. Live scores work straight away with no keys.

### API

| Endpoint | Description |
|---|---|
| `GET /api/live?lat=21.15&lon=79.09` | Live hazard scores and factors for one point |
| `POST /api/live/batch` | Scores for up to 25 points: `{ "points": [{ "id", "lat", "lon" }] }` |
| `POST /api/ai` | Ask the assistant: `{ "question", "language": "en\|hi\|mr", "hazard" }` |

## 🛠 Tech stack

Next.js 15 · React 18 · Tailwind CSS · shadcn/ui · Leaflet · MongoDB · Anthropic SDK

## 🤝 Contributing

Contributions of every size are welcome — translations, new districts, better scoring, design, docs. Read [CONTRIBUTING.md](CONTRIBUTING.md) and pick an issue labelled **good first issue**.

## 📄 License

[MIT](LICENSE) © 2026 siddhantkeswani28-rgb
